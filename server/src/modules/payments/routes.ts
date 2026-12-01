import { Router, type Request } from "express";
import { z } from "zod";
import crypto from "node:crypto";
import type { PaymentProvider } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { badRequest, notFound, HttpError } from "../../lib/errors.js";
import { PLANS } from "../../lib/plans.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { audit } from "../../lib/audit.js";
import { ADAPTERS, providerStatuses, signSandbox } from "./providers.js";
import { confirmPayment, findValidPromo, grantSubscription, quote, MONTH_DAYS } from "./service.js";
import { paymentSandboxEnabled } from "../../config.js";

export const subscriptionsRouter = Router();
export const paymentsRouter = Router();

// ---------------- Subscriptions ----------------
subscriptionsRouter.get("/plans", (_req, res) => {
  res.json({ plans: Object.values(PLANS), providers: providerStatuses(), currency: "TJS" });
});

subscriptionsRouter.get("/me", requireAuth, async (req, res) => {
  const [plan, subscriptions, gifts] = await Promise.all([
    getEffectivePlan(req.user!.id),
    prisma.subscription.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.giftCode.findMany({ where: { purchaserId: req.user!.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const active = subscriptions.find((s) => s.status !== "EXPIRED" && s.currentPeriodEnd > new Date()) ?? null;
  res.json({ plan, active, subscriptions, gifts });
});

subscriptionsRouter.post("/cancel", requireAuth, async (req, res) => {
  const s = await prisma.subscription.findFirst({ where: { userId: req.user!.id, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } } });
  if (!s) throw badRequest("NO_ACTIVE_SUBSCRIPTION");
  const u = await prisma.subscription.update({ where: { id: s.id }, data: { status: "CANCELED", cancelAtPeriodEnd: true, canceledAt: new Date() } });
  await audit(req, "subscription.cancel", "Subscription", s.id);
  res.json(u);
});

subscriptionsRouter.post("/resume", requireAuth, async (req, res) => {
  const s = await prisma.subscription.findFirst({ where: { userId: req.user!.id, status: "CANCELED", currentPeriodEnd: { gt: new Date() } } });
  if (!s) throw badRequest("NOTHING_TO_RESUME");
  res.json(await prisma.subscription.update({ where: { id: s.id }, data: { status: "ACTIVE", cancelAtPeriodEnd: false, canceledAt: null } }));
});

subscriptionsRouter.post("/gift/redeem", requireAuth, async (req, res) => {
  const { code } = parse(z.object({ code: z.string().trim().min(5).max(40) }), req.body);
  const sub = await prisma.$transaction(async (tx) => {
    const g = await tx.giftCode.findUnique({ where: { code: code.toUpperCase() } });
    if (!g || g.redeemedById) throw badRequest("GIFT_INVALID");
    const upd = await tx.giftCode.updateMany({ where: { id: g.id, redeemedById: null }, data: { redeemedById: req.user!.id, redeemedAt: new Date() } });
    if (upd.count !== 1) throw badRequest("GIFT_INVALID");
    return grantSubscription(tx, req.user!.id, g.plan, g.months * MONTH_DAYS, g.purchaserId);
  });
  await audit(req, "gift.redeem", "Subscription", sub.id);
  res.json(sub);
});

// ---------------- Payments ----------------
const planField = z.enum(["PRO", "PREMIUM", "BUSINESS"]);

paymentsRouter.post("/promo/validate", requireAuth, async (req, res) => {
  const b = parse(z.object({ code: z.string().min(2).max(40), plan: planField, months: z.union([z.literal(1), z.literal(3), z.literal(12)]).default(1) }), req.body);
  const promo = await findValidPromo(b.code, b.plan, req.user!.id);
  res.json({ code: promo.code, discountPercent: promo.discountPercent, ...quote(b.plan, b.months, promo.discountPercent) });
});

paymentsRouter.post("/checkout", requireAuth, async (req, res) => {
  const b = parse(
    z.object({
      plan: planField,
      months: z.union([z.literal(1), z.literal(3), z.literal(12)]).default(1),
      provider: z.enum(["ALIF", "DUSHANBE_CITY", "ESKHATA", "SANDBOX"]),
      promoCode: z.string().max(40).optional(),
      gift: z.boolean().default(false),
      idempotencyKey: z.string().min(16).max(64),
    }),
    req.body,
  );
  const prior = await prisma.payment.findUnique({ where: { idempotencyKey: b.idempotencyKey } });
  if (prior) {
    if (prior.userId !== req.user!.id) throw badRequest("IDEMPOTENCY_CONFLICT");
    return res.json({ payment: prior, redirectUrl: null, reused: true });
  }
  const adapter = ADAPTERS[b.provider as PaymentProvider];
  if (!adapter.ready()) throw new HttpError(503, "PAYMENT_PROVIDER_NOT_CONFIGURED", `${adapter.name}: ${adapter.status().note}`);
  const promo = b.promoCode ? await findValidPromo(b.promoCode, b.plan, req.user!.id) : null;
  const q = quote(b.plan, b.months, promo?.discountPercent ?? 0);
  if (q.totalDiram <= 0) throw badRequest("INVALID_AMOUNT");
  const payment = await prisma.payment.create({
    data: { userId: req.user!.id, provider: b.provider, plan: b.plan, months: b.months, amountDiram: q.totalDiram, discountDiram: q.discountDiram, isGift: b.gift, promoCodeId: promo?.id, idempotencyKey: b.idempotencyKey },
  });
  const { redirectUrl, externalId } = await adapter.createCheckout(payment);
  const updated = externalId ? await prisma.payment.update({ where: { id: payment.id }, data: { externalId } }) : payment;
  await audit(req, "payment.checkout", "Payment", payment.id, { provider: b.provider, plan: b.plan, amountDiram: q.totalDiram });
  res.status(201).json({ payment: updated, redirectUrl });
});

paymentsRouter.get("/history", requireAuth, async (req, res) => {
  res.json(await prisma.payment.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, include: { gift: { select: { code: true, redeemedAt: true } } } }));
});

paymentsRouter.get("/:id", requireAuth, async (req, res) => {
  const p = await prisma.payment.findUnique({ where: { id: String(req.params.id) }, include: { gift: { select: { code: true } } } });
  if (!p || p.userId !== req.user!.id) throw notFound();
  res.json(p);
});

/**
 * Provider webhooks. Signature verified by the provider adapter on the RAW body,
 * events de-duplicated by (provider, eventId), activation is idempotent.
 */
paymentsRouter.post("/webhooks/:provider", async (req: Request & { rawBody?: Buffer }, res) => {
  const key = String(req.params.provider).toUpperCase() as PaymentProvider;
  const adapter = ADAPTERS[key];
  if (!adapter || key === "MANUAL") throw notFound();
  const raw = req.rawBody ?? Buffer.from("");
  let evt;
  try {
    evt = await adapter.verifyWebhook(raw, req.headers);
  } catch (e) {
    await prisma.paymentEvent.create({ data: { provider: key, eventId: `invalid_${crypto.randomUUID()}`, signatureValid: false, payload: { body: raw.toString("utf8").slice(0, 5000) } } }).catch(() => undefined);
    throw e;
  }
  const payment = evt.paymentId
    ? await prisma.payment.findUnique({ where: { id: evt.paymentId } })
    : evt.externalId ? await prisma.payment.findUnique({ where: { provider_externalId: { provider: key, externalId: evt.externalId } } }) : null;
  if (!payment || payment.provider !== key) throw notFound("PAYMENT_NOT_FOUND");
  try {
    await prisma.paymentEvent.create({ data: { provider: key, eventId: evt.eventId, paymentId: payment.id, signatureValid: true, payload: JSON.parse(raw.toString("utf8")) } });
  } catch {
    return res.json({ ok: true, duplicate: true }); // already processed
  }
  if (evt.status === "SUCCEEDED") {
    const r = await confirmPayment(payment.id, evt.amountDiram);
    return res.json({ ok: true, status: "SUCCEEDED", already: r.already });
  }
  await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: evt.status, failureReason: `Provider reported ${evt.status}` } });
  res.json({ ok: true, status: evt.status });
});

/** DEV ONLY: simulate the gateway calling our webhook with a properly signed payload. */
paymentsRouter.post("/sandbox/:id/complete", requireAuth, async (req, res) => {
  if (!paymentSandboxEnabled) throw notFound();
  const { approve } = parse(z.object({ approve: z.boolean() }), req.body);
  const p = await prisma.payment.findUnique({ where: { id: String(req.params.id) } });
  if (!p || p.userId !== req.user!.id || p.provider !== "SANDBOX") throw notFound();
  const body = JSON.stringify({ eventId: `evt_${crypto.randomUUID()}`, paymentId: p.id, status: approve ? "SUCCEEDED" : "FAILED", amountDiram: p.amountDiram });
  const port = req.socket.localPort;
  const r = await fetch(`http://127.0.0.1:${port}/api/payments/webhooks/sandbox`, { method: "POST", headers: { "Content-Type": "application/json", "X-PA-Signature": signSandbox(body) }, body });
  res.status(r.status).json(await r.json());
});
