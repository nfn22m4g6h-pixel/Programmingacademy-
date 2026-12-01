import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireRole } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { audit } from "../../lib/audit.js";
import { badRequest } from "../../lib/errors.js";
import { confirmPayment, grantSubscription, refundPayment, MONTH_DAYS } from "../payments/service.js";
import { providerStatuses } from "../payments/providers.js";
import { finalizeOlympiad } from "../olympiad/routes.js";
import { smsStatus } from "../auth/sms.js";
import { emailStatus, sendTestEmail } from "../auth/email.js";
import { aiStatus, testAiKey } from "../../lib/ai.js";
import { setSettings } from "../../lib/settings.js";
import { runnerHealth } from "../../lib/runner.js";

export const adminRouter = Router();
adminRouter.use(requireRole("ADMIN"));

const page = (req: Request) => {
  const take = Math.min(100, Math.max(1, Number(req.query.take) || 50));
  const skip = Math.max(0, Number(req.query.skip) || 0);
  return { take, skip };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Delegate = { findMany: (a: any) => Promise<any[]>; count: (a?: any) => Promise<number>; create: (a: any) => Promise<any>; update: (a: any) => Promise<any>; delete: (a: any) => Promise<any> };

/** Generic, validated, audited CRUD for content resources. */
function crud(path: string, entity: string, delegate: Delegate, schema: z.ZodObject, opts: { include?: object; orderBy?: object; where?: (req: Request) => object } = {}) {
  adminRouter.get(`/${path}`, async (req, res) => {
    const where = opts.where?.(req) ?? {};
    const [items, total] = await Promise.all([delegate.findMany({ where, include: opts.include, orderBy: opts.orderBy ?? { createdAt: "desc" }, ...page(req) }), delegate.count({ where })]);
    res.json({ items, total });
  });
  adminRouter.post(`/${path}`, async (req, res) => {
    const data = parse(schema, req.body);
    const item = await delegate.create({ data });
    await audit(req, `${entity.toLowerCase()}.create`, entity, item.id);
    res.status(201).json(item);
  });
  adminRouter.put(`/${path}/:id`, async (req, res) => {
    const data = parse(schema.partial(), req.body);
    const item = await delegate.update({ where: { id: req.params.id }, data });
    await audit(req, `${entity.toLowerCase()}.update`, entity, item.id, { fields: Object.keys(data) });
    res.json(item);
  });
  adminRouter.delete(`/${path}/:id`, async (req, res) => {
    await delegate.delete({ where: { id: req.params.id } });
    await audit(req, `${entity.toLowerCase()}.delete`, entity, String(req.params.id));
    res.json({ ok: true });
  });
}

const lang = z.enum(["cpp", "csharp", "javascript", "typescript", "html"]);
const testCase = z.object({ input: z.string().max(20000), expected: z.string().max(20000), hidden: z.boolean().default(false) });
const question = z.object({ qRu: z.string(), qTg: z.string(), optionsRu: z.array(z.string()).min(2), optionsTg: z.array(z.string()).min(2), correct: z.number().int().min(0) });
const dt = z.coerce.date();

crud("courses", "Course", prisma.course as unknown as Delegate, z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(60), track: z.enum(["CPP", "CSHARP", "WEB"]), level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "GENERAL"]),
  titleRu: z.string().min(2).max(120), titleTg: z.string().min(2).max(120), descriptionRu: z.string().max(4000), descriptionTg: z.string().max(4000),
  order: z.number().int().default(0), requiredPlan: z.enum(["FREE", "PRO", "PREMIUM", "BUSINESS"]).default("PRO"), isPublished: z.boolean().default(true), accentColor: z.string().max(9).default("#C9A227"), teacherId: z.string().nullable().optional(),
}), { orderBy: { order: "asc" }, include: { _count: { select: { lessons: true, enrollments: true } } } });

crud("lessons", "Lesson", prisma.lesson as unknown as Delegate, z.object({
  courseId: z.string(), order: z.number().int().min(1), titleRu: z.string().min(1).max(160), titleTg: z.string().min(1).max(160), contentRu: z.string().max(100_000), contentTg: z.string().max(100_000),
  videoUrl: z.url().nullable().optional(), exampleCode: z.string().max(20000).nullable().optional(), language: lang, isPreview: z.boolean().default(false), durationMin: z.number().int().min(1).max(600).default(15),
}), { orderBy: [{ courseId: "asc" }, { order: "asc" }], where: (req) => (req.query.courseId ? { courseId: String(req.query.courseId) } : {}), include: { course: { select: { titleRu: true } } } });

crud("assignments", "Assignment", prisma.assignment as unknown as Delegate, z.object({
  courseId: z.string(), lessonId: z.string().nullable().optional(), titleRu: z.string().min(1), titleTg: z.string().min(1), descriptionRu: z.string().max(20000), descriptionTg: z.string().max(20000),
  language: lang, starterCode: z.string().max(20000).default(""), testCases: z.array(testCase).min(1).max(30), points: z.number().int().min(1).max(1000).default(10), isFinalProject: z.boolean().default(false), isAdvanced: z.boolean().default(false),
}), { where: (req) => (req.query.courseId ? { courseId: String(req.query.courseId) } : {}), include: { course: { select: { titleRu: true } } } });

crud("tests", "Test", prisma.test as unknown as Delegate, z.object({
  courseId: z.string(), lessonId: z.string().nullable().optional(), titleRu: z.string().min(1), titleTg: z.string().min(1), questions: z.array(question).min(1).max(100),
  passingScore: z.number().int().min(1).max(100).default(70), isFinal: z.boolean().default(false), isBasic: z.boolean().default(true),
}), { include: { course: { select: { titleRu: true } } } });

crud("olympiads", "Olympiad", prisma.olympiad as unknown as Delegate, z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/), titleRu: z.string().min(2), titleTg: z.string().min(2), descriptionRu: z.string().max(10000), descriptionTg: z.string().max(10000),
  language: z.enum(["cpp", "csharp"]), startsAt: dt, endsAt: dt, durationMin: z.number().int().min(10).max(1440).default(120), isPublished: z.boolean().default(true),
}), { include: { _count: { select: { problems: true, participants: true } } } });

crud("olympiad-problems", "OlympiadProblem", prisma.olympiadProblem as unknown as Delegate, z.object({
  olympiadId: z.string(), order: z.number().int().min(1), titleRu: z.string(), titleTg: z.string(), statementRu: z.string().max(20000), statementTg: z.string().max(20000),
  testCases: z.array(testCase).min(1).max(30), points: z.number().int().min(1).max(1000).default(100), starterCode: z.string().max(20000).default(""),
}), { orderBy: [{ olympiadId: "asc" }, { order: "asc" }], where: (req) => (req.query.olympiadId ? { olympiadId: String(req.query.olympiadId) } : {}) });

crud("promo-codes", "PromoCode", prisma.promoCode as unknown as Delegate, z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/), discountPercent: z.number().int().min(1).max(100), maxUses: z.number().int().min(1).default(100),
  plan: z.enum(["PRO", "PREMIUM", "BUSINESS"]).nullable().optional(), validFrom: dt.optional(), validUntil: dt.nullable().optional(), isActive: z.boolean().default(true),
}));

adminRouter.post("/olympiads/:id/finalize", async (req, res) => {
  const r = await finalizeOlympiad(String(req.params.id));
  await audit(req, "olympiad.finalize", "Olympiad", String(req.params.id), r);
  res.json(r);
});

// ---------- analytics ----------
adminRouter.get("/analytics", async (_req, res) => {
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86_400_000);
  const [byRole, newUsers, activeSubs, revenueAll, revenue30, submissions, aiCalls, enrollments, certificates, pendingPayments] = await Promise.all([
    prisma.user.groupBy({ by: ["roleId"], _count: true }),
    prisma.user.count({ where: { createdAt: { gt: d30 } } }),
    prisma.subscription.groupBy({ by: ["plan"], where: { status: { in: ["ACTIVE", "CANCELED"] }, currentPeriodEnd: { gt: now } }, _count: true }),
    prisma.payment.aggregate({ where: { status: "SUCCEEDED" }, _sum: { amountDiram: true } }),
    prisma.payment.aggregate({ where: { status: "SUCCEEDED", confirmedAt: { gt: d30 } }, _sum: { amountDiram: true } }),
    prisma.submission.count({ where: { createdAt: { gt: d30 } } }),
    prisma.aIUsage.aggregate({ where: { createdAt: { gt: d30 } }, _count: true, _sum: { inputTokens: true, outputTokens: true } }),
    prisma.enrollment.groupBy({ by: ["courseId"], _count: true, orderBy: { _count: { courseId: "desc" } }, take: 11 }),
    prisma.certificate.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
  ]);
  const roles = await prisma.role.findMany();
  const courses = await prisma.course.findMany({ where: { id: { in: enrollments.map((e) => e.courseId) } }, select: { id: true, titleRu: true } });
  const signups = await prisma.$queryRaw<{ day: Date; n: bigint }[]>`SELECT date_trunc('day', "createdAt") AS day, count(*) AS n FROM "User" WHERE "createdAt" > ${d30} GROUP BY 1 ORDER BY 1`;
  res.json({
    usersByRole: Object.fromEntries(byRole.map((r) => [roles.find((x) => x.id === r.roleId)?.key, r._count])),
    newUsers30d: newUsers,
    activeSubscriptions: Object.fromEntries(activeSubs.map((s) => [s.plan, s._count])),
    revenueTotalTjs: (revenueAll._sum.amountDiram ?? 0) / 100,
    revenue30dTjs: (revenue30._sum.amountDiram ?? 0) / 100,
    submissions30d: submissions,
    ai30d: { calls: aiCalls._count, inputTokens: aiCalls._sum.inputTokens ?? 0, outputTokens: aiCalls._sum.outputTokens ?? 0 },
    topCourses: enrollments.map((e) => ({ title: courses.find((c) => c.id === e.courseId)?.titleRu, enrollments: e._count })),
    certificates,
    pendingPayments,
    signups: signups.map((s) => ({ day: s.day.toISOString().slice(0, 10), n: Number(s.n) })),
  });
});

// ---------- integration settings (stored encrypted; values are never returned) ----------
adminRouter.put("/settings/ai", async (req, res) => {
  const { apiKey } = parse(z.object({ apiKey: z.string().trim().max(300).nullable() }), req.body);
  if (apiKey && apiKey.length < 20) throw badRequest("AI_KEY_INVALID", "This does not look like an API key");
  await setSettings({ ANTHROPIC_API_KEY: apiKey }, req.user!.id);
  await audit(req, apiKey ? "settings.ai_key_set" : "settings.ai_key_cleared", "AppSetting", "ANTHROPIC_API_KEY");
  res.json(await aiStatus());
});

adminRouter.post("/settings/ai/test", async (_req, res) => {
  res.json(await testAiKey());
});

adminRouter.put("/settings/email", async (req, res) => {
  const b = parse(
    z.object({
      from: z.string().trim().toLowerCase().pipe(z.email("INVALID_EMAIL")).nullable(),
      appPassword: z.string().max(200).optional(),
      host: z.string().trim().max(200).optional(),
      port: z.number().int().min(1).max(65535).optional(),
    }),
    req.body,
  );
  if (b.from === null) {
    await setSettings({ EMAIL_FROM: null, SMTP_USER: null, SMTP_PASS: null, SMTP_HOST: null, SMTP_PORT: null }, req.user!.id);
    await audit(req, "settings.email_cleared", "AppSetting", "EMAIL");
    return res.json(await emailStatus());
  }
  const pass = b.appPassword?.replace(/\s+/g, "");
  await setSettings({ EMAIL_FROM: b.from, SMTP_USER: b.from, SMTP_HOST: b.host || "smtp.gmail.com", SMTP_PORT: String(b.port ?? 465), ...(pass ? { SMTP_PASS: pass } : {}) }, req.user!.id);
  await audit(req, "settings.email_set", "AppSetting", "EMAIL", { from: b.from, host: b.host || "smtp.gmail.com" });
  res.json(await emailStatus());
});

adminRouter.post("/settings/email/test", async (req, res) => {
  const { to } = parse(z.object({ to: z.string().trim().pipe(z.email("INVALID_EMAIL")) }), req.body);
  await sendTestEmail(to);
  res.json({ ok: true });
});

adminRouter.get("/system", async (_req, res) => {
  res.json({ sms: smsStatus(), email: await emailStatus(), ai: await aiStatus(), runner: await runnerHealth(), payments: providerStatuses() });
});

// ---------- users (students / teachers) ----------
adminRouter.get("/users", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const role = req.query.role ? String(req.query.role) : undefined;
  const where = {
    ...(role ? { role: { key: role as "STUDENT" | "TEACHER" | "ADMIN" } } : {}),
    ...(q ? { OR: [{ phone: { contains: q } }, { profile: { firstName: { contains: q, mode: "insensitive" as const } } }, { profile: { lastName: { contains: q, mode: "insensitive" as const } } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, ...page(req), orderBy: { createdAt: "desc" }, select: { id: true, phone: true, isActive: true, createdAt: true, role: { select: { key: true } }, profile: { select: { firstName: true, lastName: true, streakCount: true } }, subscriptions: { where: { status: { not: "EXPIRED" } }, select: { plan: true, currentPeriodEnd: true } } } }),
    prisma.user.count({ where }),
  ]);
  res.json({ items, total });
});

adminRouter.patch("/users/:id", async (req, res) => {
  const b = parse(z.object({ role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).optional(), isActive: z.boolean().optional() }), req.body);
  if (req.params.id === req.user!.id && (b.role || b.isActive === false)) throw badRequest("CANNOT_MODIFY_SELF");
  const data: { isActive?: boolean; roleId?: number } = {};
  if (b.isActive !== undefined) data.isActive = b.isActive;
  if (b.role) data.roleId = (await prisma.role.findUniqueOrThrow({ where: { key: b.role } })).id;
  const u = await prisma.user.update({ where: { id: String(req.params.id) }, data });
  if (b.isActive === false) await prisma.session.updateMany({ where: { userId: u.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req, "user.update", "User", u.id, b);
  res.json({ ok: true });
});

// ---------- projects ----------
adminRouter.get("/projects", async (req, res) => {
  const [items, total] = await Promise.all([prisma.project.findMany({ ...page(req), orderBy: { updatedAt: "desc" }, select: { id: true, title: true, kind: true, isPublished: true, publishSlug: true, updatedAt: true, user: { select: { phone: true, profile: { select: { firstName: true, lastName: true } } } } } }), prisma.project.count()]);
  res.json({ items, total });
});
adminRouter.post("/projects/:id/unpublish", async (req, res) => {
  await prisma.project.update({ where: { id: String(req.params.id) }, data: { isPublished: false } });
  await audit(req, "project.unpublish", "Project", String(req.params.id));
  res.json({ ok: true });
});

// ---------- certificates ----------
adminRouter.get("/certificates", async (req, res) => {
  const [items, total] = await Promise.all([prisma.certificate.findMany({ ...page(req), orderBy: { issuedAt: "desc" } }), prisma.certificate.count()]);
  res.json({ items, total });
});
adminRouter.post("/certificates/:id/revoke", async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().min(3).max(500) }), req.body);
  await prisma.certificate.update({ where: { id: String(req.params.id) }, data: { revokedAt: new Date(), revokeReason: reason } });
  await audit(req, "certificate.revoke", "Certificate", String(req.params.id), { reason });
  res.json({ ok: true });
});

// ---------- payments & subscriptions ----------
adminRouter.get("/payments", async (req, res) => {
  const status = req.query.status ? { status: String(req.query.status) as "PENDING" } : {};
  const [items, total] = await Promise.all([prisma.payment.findMany({ where: status, ...page(req), orderBy: { createdAt: "desc" }, include: { user: { select: { phone: true, profile: { select: { firstName: true, lastName: true } } } }, events: { select: { eventId: true, signatureValid: true, receivedAt: true } } } }), prisma.payment.count({ where: status })]);
  res.json({ items, total });
});

/** Manual confirmation of an offline/bank transfer payment (audited). */
adminRouter.post("/payments/:id/confirm", async (req, res) => {
  const { reference } = parse(z.object({ reference: z.string().min(3).max(200) }), req.body);
  const r = await confirmPayment(String(req.params.id), null);
  await audit(req, "payment.manual_confirm", "Payment", String(req.params.id), { reference });
  res.json(r);
});

adminRouter.post("/payments/manual", async (req, res) => {
  const b = parse(z.object({ userId: z.string(), plan: z.enum(["PRO", "PREMIUM", "BUSINESS"]), months: z.number().int().min(1).max(24), amountTjs: z.number().min(0), reference: z.string().min(3).max(200) }), req.body);
  const p = await prisma.payment.create({ data: { userId: b.userId, provider: "MANUAL", plan: b.plan, months: b.months, amountDiram: Math.round(b.amountTjs * 100), idempotencyKey: `manual_${Date.now()}_${Math.random().toString(36).slice(2)}`, externalId: b.reference } });
  const r = await confirmPayment(p.id, null);
  await audit(req, "payment.manual_create", "Payment", p.id, b);
  res.status(201).json(r);
});

adminRouter.post("/payments/:id/refund", async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().min(3).max(500) }), req.body);
  const p = await refundPayment(String(req.params.id), reason);
  await audit(req, "payment.refund", "Payment", p.id, { reason, provider: p.provider, amountDiram: p.amountDiram, note: p.provider === "MANUAL" || p.provider === "SANDBOX" ? "recorded" : "provider refund must be executed in the bank merchant cabinet until API integration is completed" });
  res.json({ ok: true });
});

adminRouter.get("/subscriptions", async (req, res) => {
  const [items, total] = await Promise.all([prisma.subscription.findMany({ ...page(req), orderBy: { createdAt: "desc" }, include: { user: { select: { phone: true, profile: { select: { firstName: true, lastName: true } } } } } }), prisma.subscription.count()]);
  res.json({ items, total });
});

adminRouter.post("/subscriptions/grant", async (req, res) => {
  const b = parse(z.object({ userId: z.string(), plan: z.enum(["PRO", "PREMIUM", "BUSINESS"]), months: z.number().int().min(1).max(24), reason: z.string().min(3) }), req.body);
  const sub = await prisma.$transaction((tx) => grantSubscription(tx, b.userId, b.plan, b.months * MONTH_DAYS));
  await audit(req, "subscription.grant", "Subscription", sub.id, b);
  res.status(201).json(sub);
});

adminRouter.get("/audit-logs", async (req, res) => {
  const [items, total] = await Promise.all([prisma.auditLog.findMany({ ...page(req), orderBy: { createdAt: "desc" }, include: { actor: { select: { phone: true } } } }), prisma.auditLog.count()]);
  res.json({ items, total });
});
