import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { canAccessCourse, courseCompletion, refreshEnrollment } from "../../lib/progress.js";
import { notFound, paymentRequired, badRequest } from "../../lib/errors.js";
import { parse } from "../../lib/validate.js";
import { grantAchievement, touchStreak } from "../../lib/achievements.js";

export const coursesRouter = Router();

coursesRouter.get("/courses", async (req, res) => {
  const courses = await prisma.course.findMany({
    where: { isPublished: true },
    orderBy: [{ order: "asc" }],
    include: { _count: { select: { lessons: true, assignments: true, tests: true } } },
  });
  let enrollments: Record<string, number> = {};
  let plan = null;
  if (req.user) {
    plan = await getEffectivePlan(req.user.id);
    const e = await prisma.enrollment.findMany({ where: { userId: req.user.id } });
    enrollments = Object.fromEntries(e.map((x) => [x.courseId, x.progressPct]));
  }
  res.json(
    courses.map((c) => ({
      ...c,
      locked: plan ? !canAccessCourse(plan, c) : c.requiredPlan !== "FREE",
      enrolled: c.id in enrollments,
      progressPct: enrollments[c.id] ?? 0,
    })),
  );
});

coursesRouter.get("/courses/:slug", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { slug: req.params.slug },
    include: {
      lessons: { orderBy: { order: "asc" }, select: { id: true, order: true, titleRu: true, titleTg: true, isPreview: true, durationMin: true, videoUrl: true } },
      assignments: { select: { id: true, titleRu: true, titleTg: true, points: true, isFinalProject: true, isAdvanced: true, language: true, lessonId: true } },
      tests: { select: { id: true, titleRu: true, titleTg: true, isFinal: true, isBasic: true, lessonId: true, passingScore: true } },
      teacher: { select: { profile: { select: { firstName: true, lastName: true } } } },
    },
  });
  if (!course || !course.isPublished) throw notFound();
  let access = course.requiredPlan === "FREE";
  let completion = null;
  let completedLessonIds: string[] = [];
  if (req.user) {
    const plan = await getEffectivePlan(req.user.id);
    access = canAccessCourse(plan, course);
    completion = await courseCompletion(req.user.id, course.id);
    completedLessonIds = (await prisma.lessonProgress.findMany({ where: { userId: req.user.id, lesson: { courseId: course.id } }, select: { lessonId: true } })).map((x) => x.lessonId);
  }
  res.json({ ...course, access, completion, completedLessonIds });
});

coursesRouter.post("/courses/:slug/enroll", requireAuth, async (req, res) => {
  const course = await prisma.course.findUnique({ where: { slug: String(req.params.slug) } });
  if (!course) throw notFound();
  const e = await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: req.user!.id, courseId: course.id } },
    create: { userId: req.user!.id, courseId: course.id },
    update: {},
  });
  res.json(e);
});

coursesRouter.get("/lessons/:id", requireAuth, async (req, res) => {
  const lesson = await prisma.lesson.findUnique({
    where: { id: String(req.params.id) },
    include: {
      course: true,
      assignments: { select: { id: true, titleRu: true, titleTg: true, isAdvanced: true } },
      tests: { select: { id: true, titleRu: true, titleTg: true } },
    },
  });
  if (!lesson) throw notFound();
  const plan = await getEffectivePlan(req.user!.id);
  if (!lesson.isPreview && !canAccessCourse(plan, lesson.course)) throw paymentRequired("PLAN_UPGRADE_REQUIRED", "This lesson requires PRO");
  const [prev, next, done] = await Promise.all([
    prisma.lesson.findFirst({ where: { courseId: lesson.courseId, order: { lt: lesson.order } }, orderBy: { order: "desc" }, select: { id: true } }),
    prisma.lesson.findFirst({ where: { courseId: lesson.courseId, order: { gt: lesson.order } }, orderBy: { order: "asc" }, select: { id: true } }),
    prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId: req.user!.id, lessonId: lesson.id } } }),
  ]);
  res.json({ ...lesson, prevId: prev?.id ?? null, nextId: next?.id ?? null, completed: Boolean(done) });
});

coursesRouter.post("/lessons/:id/complete", requireAuth, async (req, res) => {
  const { timeSpentSec } = parse(z.object({ timeSpentSec: z.number().int().min(0).max(86_400).default(0) }), req.body ?? {});
  const lesson = await prisma.lesson.findUnique({ where: { id: String(req.params.id) }, include: { course: true } });
  if (!lesson) throw notFound();
  const plan = await getEffectivePlan(req.user!.id);
  if (!lesson.isPreview && !canAccessCourse(plan, lesson.course)) throw paymentRequired("PLAN_UPGRADE_REQUIRED");
  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: req.user!.id, lessonId: lesson.id } },
    create: { userId: req.user!.id, lessonId: lesson.id, timeSpentSec },
    update: { timeSpentSec: { increment: timeSpentSec } },
  });
  await touchStreak(req.user!.id);
  await grantAchievement(req.user!.id, "FIRST_LESSON");
  const completion = await refreshEnrollment(req.user!.id, lesson.courseId);
  res.json({ ok: true, completion });
});

// ---------- Tests (quizzes) ----------
interface Question { qRu: string; qTg: string; optionsRu: string[]; optionsTg: string[]; correct: number }

coursesRouter.get("/tests/:id", requireAuth, async (req, res) => {
  const test = await prisma.test.findUnique({ where: { id: String(req.params.id) }, include: { course: true } });
  if (!test) throw notFound();
  const plan = await getEffectivePlan(req.user!.id);
  if (!test.isBasic && !canAccessCourse(plan, test.course)) throw paymentRequired("PLAN_UPGRADE_REQUIRED");
  const questions = (test.questions as unknown as Question[]).map(({ correct: _c, ...q }) => q);
  const results = await prisma.testResult.findMany({ where: { userId: req.user!.id, testId: test.id }, orderBy: { createdAt: "desc" }, take: 5 });
  res.json({ id: test.id, titleRu: test.titleRu, titleTg: test.titleTg, passingScore: test.passingScore, isFinal: test.isFinal, course: { slug: test.course.slug, titleRu: test.course.titleRu, titleTg: test.course.titleTg }, questions, results });
});

coursesRouter.post("/tests/:id/submit", requireAuth, async (req, res) => {
  const { answers } = parse(z.object({ answers: z.array(z.number().int().min(-1).max(20)).max(100) }), req.body);
  const test = await prisma.test.findUnique({ where: { id: String(req.params.id) }, include: { course: true } });
  if (!test) throw notFound();
  const plan = await getEffectivePlan(req.user!.id);
  if (!test.isBasic && !canAccessCourse(plan, test.course)) throw paymentRequired("PLAN_UPGRADE_REQUIRED");
  const qs = test.questions as unknown as Question[];
  if (answers.length !== qs.length) throw badRequest("ANSWER_COUNT_MISMATCH");
  const correct = qs.reduce((n, q, i) => n + (q.correct === answers[i] ? 1 : 0), 0);
  const score = Math.round((correct / qs.length) * 100);
  const passed = score >= test.passingScore;
  const result = await prisma.testResult.create({ data: { userId: req.user!.id, testId: test.id, score, passed, answers } });
  if (passed) await touchStreak(req.user!.id);
  const completion = await refreshEnrollment(req.user!.id, test.courseId);
  res.json({ ...result, correctAnswers: qs.map((q) => q.correct), completion });
});
