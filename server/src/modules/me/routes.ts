import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { notFound } from "../../lib/errors.js";

export const meRouter = Router();
export const publicRouter = Router();

meRouter.use(requireAuth);

meRouter.get("/dashboard", async (req, res) => {
  const uid = req.user!.id;
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [profile, plan, enrollments, weekLessons, accepted, recent, achievements, certificates, unread, weekTime] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: uid } }),
    getEffectivePlan(uid),
    prisma.enrollment.findMany({ where: { userId: uid }, include: { course: { select: { slug: true, titleRu: true, titleTg: true, track: true, level: true, accentColor: true } } }, orderBy: { startedAt: "desc" } }),
    prisma.lessonProgress.count({ where: { userId: uid, completedAt: { gt: weekAgo } } }),
    prisma.submission.findMany({ where: { userId: uid, status: "ACCEPTED" }, distinct: ["assignmentId"], select: { id: true } }),
    prisma.lessonProgress.findMany({ where: { userId: uid }, orderBy: { completedAt: "desc" }, take: 5, include: { lesson: { select: { id: true, titleRu: true, titleTg: true, course: { select: { slug: true, titleRu: true, titleTg: true } } } } } }),
    prisma.userAchievement.count({ where: { userId: uid } }),
    prisma.certificate.count({ where: { userId: uid } }),
    prisma.notification.count({ where: { userId: uid, readAt: null } }),
    prisma.lessonProgress.aggregate({ where: { userId: uid, completedAt: { gt: weekAgo } }, _sum: { timeSpentSec: true } }),
  ]);
  // Activity heat-map for last 28 days
  const since = new Date(Date.now() - 28 * 86_400_000);
  const [lp, subs] = await Promise.all([
    prisma.lessonProgress.findMany({ where: { userId: uid, completedAt: { gt: since } }, select: { completedAt: true } }),
    prisma.submission.findMany({ where: { userId: uid, createdAt: { gt: since } }, select: { createdAt: true } }),
  ]);
  const activity: Record<string, number> = {};
  for (const d of [...lp.map((x) => x.completedAt), ...subs.map((x) => x.createdAt)]) {
    const k = d.toISOString().slice(0, 10);
    activity[k] = (activity[k] ?? 0) + 1;
  }
  res.json({
    profile,
    plan,
    enrollments,
    stats: { weekLessons, weekMinutes: Math.round((weekTime._sum.timeSpentSec ?? 0) / 60), solvedTasks: accepted.length, achievements, certificates, unread },
    goals: { weeklyLessons: profile?.weeklyGoalLessons ?? 5, weeklyDone: weekLessons, dailyMinutes: profile?.dailyGoalMinutes ?? 30 },
    recent,
    activity,
  });
});

meRouter.get("/profile", async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { profile: true } });
  res.json({ phone: user.phone, email: user.email, locale: user.locale, referralCode: user.referralCode, profile: user.profile });
});

meRouter.put("/profile", async (req, res) => {
  const b = parse(
    z.object({
      firstName: z.string().trim().min(1).max(60).optional(),
      lastName: z.string().trim().min(1).max(60).optional(),
      bio: z.string().max(500).optional(),
      city: z.string().max(60).optional(),
      country: z.string().max(60).optional(),
      portfolioPublic: z.boolean().optional(),
      dailyGoalMinutes: z.number().int().min(5).max(600).optional(),
      weeklyGoalLessons: z.number().int().min(1).max(100).optional(),
      locale: z.enum(["ru", "tg"]).optional(),
    }),
    req.body,
  );
  const { locale, ...profile } = b;
  if (locale) await prisma.user.update({ where: { id: req.user!.id }, data: { locale } });
  res.json(await prisma.profile.update({ where: { userId: req.user!.id }, data: profile }));
});

meRouter.get("/history", async (req, res) => {
  res.json(
    await prisma.lessonProgress.findMany({
      where: { userId: req.user!.id },
      orderBy: { completedAt: "desc" },
      take: 100,
      include: { lesson: { select: { id: true, titleRu: true, titleTg: true, course: { select: { slug: true, titleRu: true, titleTg: true } } } } },
    }),
  );
});

meRouter.get("/test-results", async (req, res) => {
  res.json(await prisma.testResult.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 100, include: { test: { select: { id: true, titleRu: true, titleTg: true, isFinal: true, course: { select: { titleRu: true, titleTg: true } } } } } }));
});

meRouter.get("/achievements", async (req, res) => {
  const [all, mine] = await Promise.all([prisma.achievement.findMany(), prisma.userAchievement.findMany({ where: { userId: req.user!.id } })]);
  const earned = new Map(mine.map((m) => [m.achievementId, m.earnedAt]));
  res.json(all.map((a) => ({ ...a, earnedAt: earned.get(a.id) ?? null })));
});

meRouter.get("/notifications", async (req, res) => {
  res.json(await prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 50 }));
});
meRouter.post("/notifications/read-all", async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
  res.json({ ok: true });
});
meRouter.post("/notifications/:id/read", async (req, res) => {
  await prisma.notification.updateMany({ where: { id: String(req.params.id), userId: req.user!.id }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

meRouter.get("/referrals", async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  const list = await prisma.referral.findMany({ where: { referrerId: req.user!.id }, include: { referred: { select: { createdAt: true, profile: { select: { firstName: true } } } } }, orderBy: { createdAt: "desc" } });
  res.json({ code: user.referralCode, referrals: list.map((r) => ({ name: r.referred.profile?.firstName, joinedAt: r.referred.createdAt, rewardGranted: r.rewardGranted })) });
});

meRouter.get("/feedback", async (req, res) => {
  res.json(await prisma.teacherFeedback.findMany({ where: { studentId: req.user!.id }, orderBy: { createdAt: "desc" }, include: { teacher: { select: { profile: { select: { firstName: true, lastName: true } } } }, submission: { select: { assignment: { select: { titleRu: true, titleTg: true } } } }, project: { select: { title: true } } } }));
});

meRouter.get("/projects", async (req, res) => {
  res.json(await prisma.project.findMany({ where: { userId: req.user!.id }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, kind: true, isPublished: true, publishSlug: true, showInPortfolio: true, updatedAt: true } }));
});

meRouter.get("/analytics", async (req, res) => {
  const plan = await getEffectivePlan(req.user!.id);
  if (!plan.advancedAnalytics) return res.status(402).json({ error: { code: "PLAN_UPGRADE_REQUIRED" } });
  const subs = await prisma.submission.groupBy({ by: ["status"], where: { userId: req.user!.id }, _count: true });
  const byLang = await prisma.submission.groupBy({ by: ["language"], where: { userId: req.user!.id, status: "ACCEPTED" }, _count: true });
  const tests = await prisma.testResult.aggregate({ where: { userId: req.user!.id }, _avg: { score: true }, _count: true });
  res.json({ submissionsByStatus: subs, acceptedByLanguage: byLang, avgTestScore: Math.round(tests._avg.score ?? 0), testsTaken: tests._count });
});

// ----------- search -----------
publicRouter.get("/search", async (req, res) => {
  const q = String(req.query.q ?? "").trim().slice(0, 80);
  if (q.length < 2) return res.json({ courses: [], lessons: [], olympiads: [] });
  const ci = { contains: q, mode: "insensitive" as const };
  const [courses, lessons, olympiads] = await Promise.all([
    prisma.course.findMany({ where: { isPublished: true, OR: [{ titleRu: ci }, { titleTg: ci }, { descriptionRu: ci }, { descriptionTg: ci }] }, take: 8, select: { slug: true, titleRu: true, titleTg: true, track: true, level: true } }),
    prisma.lesson.findMany({ where: { course: { isPublished: true }, OR: [{ titleRu: ci }, { titleTg: ci }] }, take: 10, select: { id: true, titleRu: true, titleTg: true, course: { select: { slug: true, titleRu: true, titleTg: true } } } }),
    prisma.olympiad.findMany({ where: { isPublished: true, OR: [{ titleRu: ci }, { titleTg: ci }] }, take: 5, select: { slug: true, titleRu: true, titleTg: true } }),
  ]);
  res.json({ courses, lessons, olympiads });
});

// ----------- public portfolio -----------
publicRouter.get("/portfolio/:slug", async (req, res) => {
  const p = await prisma.profile.findUnique({ where: { portfolioSlug: req.params.slug } });
  if (!p || !p.portfolioPublic) throw notFound();
  const [projects, certificates, achievements, solved] = await Promise.all([
    prisma.project.findMany({ where: { userId: p.userId, showInPortfolio: true, isPublished: true }, select: { title: true, description: true, publishSlug: true, updatedAt: true } }),
    prisma.certificate.findMany({ where: { userId: p.userId, revokedAt: null }, select: { number: true, titleRu: true, titleTg: true, kind: true, placeRank: true, issuedAt: true, verificationCode: true } }),
    prisma.userAchievement.findMany({ where: { userId: p.userId }, include: { achievement: true } }),
    prisma.submission.findMany({ where: { userId: p.userId, status: "ACCEPTED" }, distinct: ["assignmentId"], select: { id: true } }),
  ]);
  res.json({ firstName: p.firstName, lastName: p.lastName, bio: p.bio, city: p.city, streak: p.longestStreak, projects, certificates, achievements: achievements.map((a) => a.achievement), solvedTasks: solved.length });
});
