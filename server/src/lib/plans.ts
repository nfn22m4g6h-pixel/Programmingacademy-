import type { PlanKey } from "@prisma/client";

export interface PlanDef {
  key: PlanKey;
  priceTjs: number;
  rank: number;
  fullCourses: boolean;
  weeklyPracticeLimit: number | null; // null = unlimited
  advancedPractice: boolean;
  webStudio: boolean;
  aiDailyLimit: number;
  certificates: boolean;
  advancedProjects: boolean;
  priorityFeedback: boolean;
  advancedAnalytics: boolean;
  teacherDashboard: boolean;
  maxGroupSeats: number;
}

export const PLANS: Record<PlanKey, PlanDef> = {
  FREE: { key: "FREE", priceTjs: 0, rank: 0, fullCourses: false, weeklyPracticeLimit: 5, advancedPractice: false, webStudio: false, aiDailyLimit: 0, certificates: false, advancedProjects: false, priorityFeedback: false, advancedAnalytics: false, teacherDashboard: false, maxGroupSeats: 0 },
  PRO: { key: "PRO", priceTjs: 99, rank: 1, fullCourses: true, weeklyPracticeLimit: null, advancedPractice: true, webStudio: true, aiDailyLimit: 30, certificates: true, advancedProjects: false, priorityFeedback: false, advancedAnalytics: false, teacherDashboard: false, maxGroupSeats: 0 },
  PREMIUM: { key: "PREMIUM", priceTjs: 199, rank: 2, fullCourses: true, weeklyPracticeLimit: null, advancedPractice: true, webStudio: true, aiDailyLimit: 150, certificates: true, advancedProjects: true, priorityFeedback: true, advancedAnalytics: true, teacherDashboard: false, maxGroupSeats: 0 },
  BUSINESS: { key: "BUSINESS", priceTjs: 499, rank: 3, fullCourses: true, weeklyPracticeLimit: null, advancedPractice: true, webStudio: true, aiDailyLimit: 150, certificates: true, advancedProjects: true, priorityFeedback: true, advancedAnalytics: true, teacherDashboard: true, maxGroupSeats: 20 },
};

export type Feature = keyof Pick<PlanDef, "fullCourses" | "advancedPractice" | "webStudio" | "certificates" | "advancedProjects" | "priorityFeedback" | "advancedAnalytics" | "teacherDashboard">;
