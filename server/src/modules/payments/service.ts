import type { PlanKey, Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { PLANS } from "../../lib/plans.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { humanCode } from "../../lib/crypto.js";
import { notify } from "../../lib/notify.js";

const DAY = 86_400_000;
export const MONTH_DAYS = 30;

export function quote(plan: PlanKey, months: number, discountPercent = 0) {
  const base = PLANS[plan].priceTjs * 100 * months;
  const discount = Math.floor((base * discountPercent) / 100);
  return { baseDiram: base, discountDiram: discount, totalDiram: base - discount };
}

export async function findValidPromo(code: string, plan: PlanKey, userId: string) {
  const p = await prisma.promoCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  const now = new Date();
  if (!p || !p.isActive || p.validFrom > now || (p.validUntil && p.validUntil < now) || p.usedCount >= p.maxUses || (p.plan && p.plan !== plan)) throw badRequest("PROMO_INVALID");
  const used = await prisma.promoRedemption.findUnique({ where: { promoCodeId_userId: { promoCodeId: p.id, userId } } });
  if (used) throw badRequest("PROMO_ALREADY_USED");
  return p;
}

/** Grants or extends a subscription. Same plan → extend; different plan → new period starting now. */
export async function grantSubscription(tx: Prisma.TransactionClient, userId: string, plan: PlanKey, days: number, giftedById?: string) {
  const now = new Date();
  const current = await tx.subscription.findFirst({ where: { userId, status: { in: ["ACTIVE", "CANCELED"] }, currentPeriodEnd: { gt: now } }, orderBy: { currentPeriodEnd: "desc" } });
  let sub;
  if (current && current.plan === plan) {
    sub = await tx.subscription.update({ where: { id: current.id }, data: { currentPeriodEnd: new Date(current.currentPeriodEnd.getTime() + days * DAY), status: "ACTIVE", cancelAtPeriodEnd: false, canceledAt: null } });
  } else {
    if (current) await tx.subscription.update({ where: { id: current.id }, data: { status: "EXPIRED", currentPeriodEnd: now } });
    sub = await tx.subscription.create({ data: { userId, plan, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + days * DAY), giftedById } });
  }
  if (plan === "BUSINESS") {
    const existing = await tx.group.findFirst({ where: { ownerId: userId } });
    if (existing) await tx.group.update({ where: { id: existing.id }, data: { subscriptionId: sub.id } });
    else await tx.group.create({ data: { ownerId: userId, name: "My group", subscriptionId: sub.id, maxSeats: PLANS.BUSINESS.maxGroupSeats } });
  }
  return sub;
}

/**
 * Confirms a payment after verified provider confirmation (or audited admin action).
 * Idempotent: a second confirmation of the same payment is a no-op.
 */
export async function confirmPayment(paymentId: string, amountDiram: number | null) {
  const result = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw notFound("PAYMENT_NOT_FOUND");
    if (p.status === "SUCCEEDED") return { payment: p, already: true, gift: null as null | { code: string } };
    if (p.status !== "PENDING") throw badRequest("PAYMENT_NOT_PENDING");
    if (amountDiram !== null && amountDiram !== p.amountDiram) {
      await tx.payment.update({ where: { id: p.id }, data: { status: "FAILED", failureReason: `Amount mismatch: expected ${p.amountDiram}, got ${amountDiram}` } });
      throw badRequest("AMOUNT_MISMATCH");
    }
    const locked = await tx.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "SUCCEEDED", confirmedAt: new Date() } });
    if (locked.count !== 1) return { payment: p, already: true, gift: null };

    if (p.promoCodeId) {
      await tx.promoCode.update({ where: { id: p.promoCodeId }, data: { usedCount: { increment: 1 } } });
      await tx.promoRedemption.create({ data: { promoCodeId: p.promoCodeId, userId: p.userId, paymentId: p.id } });
    }
    let gift = null;
    if (p.isGift) {
      gift = await tx.giftCode.create({ data: { code: `GIFT-${humanCode(10)}`, plan: p.plan, months: p.months, purchaserId: p.userId, paymentId: p.id } });
    } else {
      const sub = await grantSubscription(tx, p.userId, p.plan, p.months * MONTH_DAYS);
      await tx.payment.update({ where: { id: p.id }, data: { subscriptionId: sub.id } });
    }
    // Referral reward: referrer gets +7 days PRO when the referred user makes their first payment.
    const firstPaid = (await tx.payment.count({ where: { userId: p.userId, status: "SUCCEEDED" } })) === 1;
    const ref = firstPaid ? await tx.referral.findUnique({ where: { referredId: p.userId } }) : null;
    if (ref && !ref.rewardGranted) {
      await tx.referral.update({ where: { id: ref.id }, data: { rewardGranted: true } });
      const refCurrent = await tx.subscription.findFirst({ where: { userId: ref.referrerId, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } } });
      await grantSubscription(tx, ref.referrerId, refCurrent?.plan ?? "PRO", 7);
    }
    return { payment: { ...p, status: "SUCCEEDED" as const }, already: false, gift, referrerRewarded: ref?.referrerId };
  });
  if (!result.already) {
    await notify(result.payment.userId, "PAYMENT_SUCCEEDED", {
      titleRu: "Оплата подтверждена",
      titleTg: "Пардохт тасдиқ шуд",
      bodyRu: result.gift ? `Подарочный код: ${result.gift.code}` : `Тариф ${result.payment.plan} активирован.`,
      bodyTg: result.gift ? `Рамзи тӯҳфа: ${result.gift.code}` : `Тарифи ${result.payment.plan} фаъол шуд.`,
    }, "/subscription");
  }
  return result;
}

export async function refundPayment(paymentId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: paymentId }, include: { subscription: true, gift: true } });
    if (!p) throw notFound();
    if (p.status !== "SUCCEEDED") throw badRequest("PAYMENT_NOT_REFUNDABLE");
    await tx.payment.update({ where: { id: p.id }, data: { status: "REFUNDED", refundedAt: new Date(), refundReason: reason } });
    if (p.subscription) {
      const end = new Date(p.subscription.currentPeriodEnd.getTime() - p.months * MONTH_DAYS * DAY);
      const expired = end <= new Date();
      await tx.subscription.update({ where: { id: p.subscription.id }, data: { currentPeriodEnd: expired ? new Date() : end, status: expired ? "EXPIRED" : p.subscription.status } });
    }
    if (p.gift && !p.gift.redeemedById) await tx.giftCode.delete({ where: { id: p.gift.id } });
    return p;
  });
}

/** Periodic maintenance: expire ended subscriptions, remind about renewals. */
export async function runSubscriptionMaintenance() {
  const now = new Date();
  const expired = await prisma.subscription.updateMany({ where: { status: { in: ["ACTIVE", "CANCELED"] }, currentPeriodEnd: { lte: now } }, data: { status: "EXPIRED" } });
  const soon = await prisma.subscription.findMany({ where: { status: "ACTIVE", cancelAtPeriodEnd: false, currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + 3 * DAY) } } });
  for (const s of soon) {
    const already = await prisma.notification.findFirst({ where: { userId: s.userId, type: "RENEWAL_REMINDER", createdAt: { gt: new Date(now.getTime() - 3 * DAY) } } });
    if (!already)
      await notify(s.userId, "RENEWAL_REMINDER", {
        titleRu: "Подписка скоро закончится",
        titleTg: "Обуна ба наздикӣ ба охир мерасад",
        bodyRu: `Тариф ${s.plan} действует до ${s.currentPeriodEnd.toISOString().slice(0, 10)}. Продлите, чтобы не потерять доступ.`,
        bodyTg: `Тарифи ${s.plan} то ${s.currentPeriodEnd.toISOString().slice(0, 10)} амал мекунад. Барои нигоҳ доштани дастрасӣ тамдид кунед.`,
      }, "/subscription");
  }
  return { expired: expired.count, reminded: soon.length };
}
