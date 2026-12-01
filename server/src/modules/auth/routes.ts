import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { parse } from "../../lib/validate.js";
import { normalizePhone } from "../../lib/phone.js";
import { badRequest, unauthorized, HttpError } from "../../lib/errors.js";
import { humanCode, randomToken, sha256 } from "../../lib/crypto.js";
import { audit } from "../../lib/audit.js";
import { notify } from "../../lib/notify.js";
import { createSession, destroySession, requireAuth } from "../../middleware/auth.js";
import { authLimiter, otpLimiter } from "../../middleware/security.js";
import { sms, smsStatus } from "./sms.js";
import { emailOtp, emailStatus } from "./email.js";
import { getEffectivePlan } from "../../lib/entitlements.js";

export const authRouter = Router();
const OTP_TTL_MS = 10 * 60_000;
const VERIFY_TOKEN_TTL_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
/** Must match LEGAL_VERSION in web/src/pages/legal-content.ts; bump both when the legal texts change. */
export const TERMS_VERSION = "2026-11-29";

const phoneField = z.string().min(5).max(20).transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) {
    ctx.addIssue({ code: "custom", message: "INVALID_PHONE" });
    return z.NEVER;
  }
  return p;
});
const password = z.string().min(8, "PASSWORD_TOO_SHORT").max(128).regex(/[A-Za-z]/, "PASSWORD_NEEDS_LETTER").regex(/\d/, "PASSWORD_NEEDS_DIGIT");
const purpose = z.enum(["REGISTER", "RESET_PASSWORD"]);
const channel = z.enum(["sms", "email"]).default("sms");
const emailField = z.string().trim().toLowerCase().pipe(z.email("INVALID_EMAIL")).pipe(z.string().max(254));

authRouter.get("/sms-status", (_req, res) => res.json(smsStatus()));
/** Which channels can deliver one-time codes right now (the UI offers only these). */
authRouter.get("/otp-channels", async (_req, res) => res.json({ sms: smsStatus(), email: await emailStatus() }));

authRouter.post("/otp/request", otpLimiter, async (req, res) => {
  const body = parse(z.object({ phone: phoneField, purpose, channel, email: emailField.optional() }), req.body);
  const existing = await prisma.user.findUnique({ where: { phone: body.phone } });
  if (body.purpose === "REGISTER" && existing) throw new HttpError(409, "PHONE_TAKEN");
  // For password reset we never reveal whether the number is registered.
  if (body.purpose === "RESET_PASSWORD" && !existing) return res.json({ sent: true, expiresInSec: OTP_TTL_MS / 1000 });

  // Where the code goes: the phone itself, or an email (new for registration, the one on file for reset).
  let emailTarget: string | null = null;
  if (body.channel === "email") {
    if (body.purpose === "REGISTER") {
      if (!body.email) throw badRequest("EMAIL_REQUIRED");
      if (await prisma.user.findUnique({ where: { email: body.email } })) throw new HttpError(409, "EMAIL_TAKEN");
      emailTarget = body.email;
    } else {
      if (!existing?.email) return res.json({ sent: true, expiresInSec: OTP_TTL_MS / 1000 }); // no email on file: don't reveal it
      emailTarget = existing.email;
    }
  }

  const recent = await prisma.otpChallenge.findFirst({ where: { phone: body.phone, purpose: body.purpose, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent) throw new HttpError(429, "OTP_COOLDOWN", "Wait 60 seconds before requesting a new code");

  const { codeHash } = emailTarget ? await emailOtp.send(emailTarget) : await sms.send(body.phone);
  await prisma.otpChallenge.create({
    data: { phone: body.phone, purpose: body.purpose, channel: body.channel, email: emailTarget, provider: emailTarget ? emailOtp.name : sms.name, codeHash, expiresAt: new Date(Date.now() + OTP_TTL_MS), ip: req.ip },
  });
  res.json({ sent: true, expiresInSec: OTP_TTL_MS / 1000, channel: body.channel });
});

authRouter.post("/otp/verify", authLimiter, async (req, res) => {
  const body = parse(z.object({ phone: phoneField, purpose, code: z.string().regex(/^\d{4,8}$/) }), req.body);
  const ch = await prisma.otpChallenge.findFirst({
    where: { phone: body.phone, purpose: body.purpose, verifiedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!ch) throw badRequest("OTP_EXPIRED");
  if (ch.attempts >= MAX_ATTEMPTS) throw new HttpError(429, "OTP_TOO_MANY_ATTEMPTS");
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { attempts: { increment: 1 } } });
  const ok = ch.channel === "email" && ch.email ? await emailOtp.check(ch.email, body.code, ch.codeHash) : await sms.check(body.phone, body.code, ch.codeHash);
  if (!ok) throw badRequest("OTP_INVALID");
  const verifyToken = randomToken(24);
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { verifiedAt: new Date(), verifyToken: sha256(verifyToken) } });
  res.json({ verifyToken });
});

async function consumeVerifyToken(token: string, p: "REGISTER" | "RESET_PASSWORD") {
  const ch = await prisma.otpChallenge.findUnique({ where: { verifyToken: sha256(token) } });
  if (!ch || ch.purpose !== p || ch.consumedAt || !ch.verifiedAt || ch.verifiedAt.getTime() + VERIFY_TOKEN_TTL_MS < Date.now()) {
    throw badRequest("VERIFICATION_REQUIRED");
  }
  const upd = await prisma.otpChallenge.updateMany({ where: { id: ch.id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (upd.count !== 1) throw badRequest("VERIFICATION_REQUIRED");
  return { phone: ch.phone, channel: ch.channel, email: ch.email };
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9а-яёғӣқӯҳҷ]+/gi, "-").replace(/^-|-$/g, "").slice(0, 30) || "student";

authRouter.post("/register", authLimiter, async (req, res) => {
  const body = parse(
    z.object({
      verifyToken: z.string().min(10),
      password,
      firstName: z.string().trim().min(1).max(60),
      lastName: z.string().trim().min(1).max(60),
      locale: z.enum(["ru", "tg"]).default("ru"),
      referralCode: z.string().trim().max(20).optional(),
      acceptTerms: z.literal(true, { message: "TERMS_REQUIRED" }),
    }),
    req.body,
  );
  const verified = await consumeVerifyToken(body.verifyToken, "REGISTER");
  const phone = verified.phone;
  if (verified.email && (await prisma.user.findUnique({ where: { email: verified.email } }))) throw new HttpError(409, "EMAIL_TAKEN");
  const studentRole = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
  const referrer = body.referralCode ? await prisma.user.findUnique({ where: { referralCode: body.referralCode.toUpperCase() } }) : null;

  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: {
        phone,
        passwordHash: await bcrypt.hash(body.password, 12),
        roleId: studentRole.id,
        // Only the channel the code was actually delivered to counts as verified.
        phoneVerifiedAt: verified.channel === "sms" ? new Date() : null,
        email: verified.email,
        emailVerifiedAt: verified.email ? new Date() : null,
        termsAcceptedAt: new Date(),
        termsVersion: TERMS_VERSION,
        locale: body.locale,
        referralCode: humanCode(8),
        referredById: referrer?.id,
        profile: {
          create: { firstName: body.firstName, lastName: body.lastName, portfolioSlug: `${slugify(body.firstName + "-" + body.lastName)}-${humanCode(4).toLowerCase()}` },
        },
      },
    });
    if (referrer) await tx.referral.create({ data: { referrerId: referrer.id, referredId: u.id } });
    return u;
  });
  await notify(user.id, "WELCOME", {
    titleRu: "Добро пожаловать в Programming Academy!",
    titleTg: "Ба Programming Academy хуш омадед!",
    bodyRu: "Начните с вводного курса и выполните первое задание.",
    bodyTg: "Аз курси муқаддимавӣ оғоз кунед ва вазифаи аввалро иҷро намоед.",
  }, "/courses");
  if (referrer) {
    await notify(referrer.id, "REFERRAL_JOINED", {
      titleRu: "Ваш друг присоединился",
      titleTg: "Дӯсти шумо пайваст шуд",
      bodyRu: "Бонус будет начислен после его первой оплаты.",
      bodyTg: "Бонус пас аз пардохти аввалини ӯ дода мешавад.",
    });
  }
  req.user = { id: user.id, role: "STUDENT", phone, sessionId: "" };
  await audit(req, "user.register", "User", user.id);
  await createSession(req, res, user.id);
  res.status(201).json({ id: user.id });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const body = parse(z.object({ phone: phoneField, password: z.string().min(1).max(128) }), req.body);
  const user = await prisma.user.findUnique({ where: { phone: body.phone } });
  // constant-ish time: always run bcrypt
  const ok = await bcrypt.compare(body.password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
  if (!user || !ok || !user.isActive) throw unauthorized("INVALID_CREDENTIALS");
  await createSession(req, res, user.id);
  await prisma.auditLog.create({ data: { actorId: user.id, action: "user.login", entity: "User", entityId: user.id, ip: req.ip } });
  res.json({ ok: true });
});

authRouter.post("/logout", requireAuth, async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

/** Change password while logged in: requires the current password; other sessions are signed out. */
authRouter.post("/password/change", authLimiter, requireAuth, async (req, res) => {
  const body = parse(z.object({ currentPassword: z.string().min(1).max(128), password }), req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw badRequest("WRONG_PASSWORD");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(body.password, 12) } });
  await prisma.session.updateMany({ where: { userId: user.id, revokedAt: null, id: { not: req.user!.sessionId } }, data: { revokedAt: new Date() } });
  await audit(req, "user.password_change", "User", user.id);
  res.json({ ok: true });
});

authRouter.post("/password/reset", authLimiter, async (req, res) => {
  const body = parse(z.object({ verifyToken: z.string().min(10), password }), req.body);
  const { phone } = await consumeVerifyToken(body.verifyToken, "RESET_PASSWORD");
  const user = await prisma.user.update({ where: { phone }, data: { passwordHash: await bcrypt.hash(body.password, 12) } });
  await prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "user.password_reset", entity: "User", entityId: user.id, ip: req.ip } });
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: { profile: true, role: true },
  });
  const plan = await getEffectivePlan(user.id);
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  res.json({
    id: user.id,
    phone: user.phone,
    email: user.email,
    role: user.role.key,
    locale: user.locale,
    referralCode: user.referralCode,
    profile: user.profile,
    plan,
    unreadNotifications: unread,
  });
});
