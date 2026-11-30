export type Locale = "ru" | "tg";
export type PlanKey = "FREE" | "PRO" | "PREMIUM" | "BUSINESS";
export interface Plan {
  key: PlanKey; priceTjs: number; rank: number; fullCourses: boolean; weeklyPracticeLimit: number | null; advancedPractice: boolean; webStudio: boolean;
  aiDailyLimit: number; certificates: boolean; advancedProjects: boolean; priorityFeedback: boolean; advancedAnalytics: boolean; teacherDashboard: boolean; maxGroupSeats: number;
}
export interface Profile {
  firstName: string; lastName: string; bio?: string | null; city?: string | null; country?: string | null; portfolioSlug: string; portfolioPublic: boolean;
  dailyGoalMinutes: number; weeklyGoalLessons: number; streakCount: number; longestStreak: number; avatarColor: string;
}
export interface Me {
  id: string; phone: string; email: string | null; role: "STUDENT" | "TEACHER" | "ADMIN"; locale: Locale; referralCode: string; profile: Profile; plan: Plan; unreadNotifications: number;
}
export interface Course {
  id: string; slug: string; track: "CPP" | "CSHARP" | "WEB"; level: string; titleRu: string; titleTg: string; descriptionRu: string; descriptionTg: string;
  requiredPlan: PlanKey; accentColor: string; locked?: boolean; enrolled?: boolean; progressPct?: number; _count?: { lessons: number; assignments: number; tests: number };
}
export interface Bi { titleRu: string; titleTg: string }
