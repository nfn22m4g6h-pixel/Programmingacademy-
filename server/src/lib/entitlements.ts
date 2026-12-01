import type { PlanKey } from "@prisma/client";
import { prisma } from "./db.js";
import { PLANS, type Feature, type PlanDef } from "./plans.js";
import { paymentRequired } from "./errors.js";

/**
 * Effective plan = best of: own active subscription, or membership in a BUSINESS group
 * whose subscription is active. Staff (teacher/admin) get BUSINESS-level access.
 */
export async function getEffectivePlan(userId: string): Promise<PlanDef> {
  const now = new Date();
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (user && user.role.key !== "STUDENT") return PLANS.BUSINESS;
  const subs = await prisma.subscription.findMany({
    where: { userId, status: { in: ["ACTIVE", "CANCELED"] }, currentPeriodEnd: { gt: now } },
  });
  const memberships = await prisma.groupMember.findMany({
    where: { userId, group: { subscription: { status: { in: ["ACTIVE", "CANCELED"] }, currentPeriodEnd: { gt: now } } } },
  });
  let best: PlanKey = "FREE";
  for (const s of subs) if (PLANS[s.plan].rank > PLANS[best].rank) best = s.plan;
  if (memberships.length && PLANS.PRO.rank > PLANS[best].rank) best = "PRO"; // group members receive PRO features
  return PLANS[best];
}

export async function requireFeature(userId: string, feature: Feature) {
  const plan = await getEffectivePlan(userId);
  if (!plan[feature]) throw paymentRequired("PLAN_UPGRADE_REQUIRED", `Feature '${feature}' is not included in plan ${plan.key}`);
  return plan;
}
