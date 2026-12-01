import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { runLimiter } from "../../middleware/security.js";
import { parse } from "../../lib/validate.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { canAccessCourse, refreshEnrollment } from "../../lib/progress.js";
import { grade, gradeHtml, runCode, type RunnerLanguage, type StoredTestCase } from "../../lib/runner.js";
import { notFound, paymentRequired, badRequest, HttpError } from "../../lib/errors.js";
import { grantAchievement, touchStreak } from "../../lib/achievements.js";

export const practiceRouter = Router();
practiceRouter.use(requireAuth);

const runnable = (l: string): l is RunnerLanguage => ["cpp", "csharp", "javascript", "typescript"].includes(l);

async function weeklyUsage(userId: string) {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const rows = await prisma.submission.findMany({ where: { userId, assignmentId: { not: null }, createdAt: { gt: since } }, distinct: ["assignmentId"], select: { assignmentId: true } });
  return rows.map((r) => r.assignmentId!);
}

practiceRouter.get("/assignments", async (req, res) => {
  const plan = await getEffectivePlan(req.user!.id);
  const list = await prisma.assignment.findMany({
    include: { course: { select: { slug: true, titleRu: true, titleTg: true, requiredPlan: true, track: true } } },
    orderBy: [{ course: { order: "asc" } }, { createdAt: "asc" }],
  });
  const accepted = new Set((await prisma.submission.findMany({ where: { userId: req.user!.id, status: "ACCEPTED" }, select: { assignmentId: true } })).map((s) => s.assignmentId));
  const used = await weeklyUsage(req.user!.id);
  res.json({
    weeklyLimit: plan.weeklyPracticeLimit,
    weeklyUsed: used.length,
    items: list.map(({ testCases: _t, starterCode: _s, ...a }) => ({
      ...a,
      solved: accepted.has(a.id),
      locked: !canAccessCourse(plan, a.course) || (a.isAdvanced && !plan.advancedPractice),
    })),
  });
});

practiceRouter.get("/assignments/:id", async (req, res) => {
  const a = await prisma.assignment.findUnique({ where: { id: String(req.params.id) }, include: { course: true } });
  if (!a) throw notFound();
  const plan = await getEffectivePlan(req.user!.id);
  const locked = !canAccessCourse(plan, a.course) || (a.isAdvanced && !plan.advancedPractice);
  if (locked) throw paymentRequired("PLAN_UPGRADE_REQUIRED");
  const draft = await prisma.codeDraft.findUnique({ where: { userId_assignmentId: { userId: req.user!.id, assignmentId: a.id } } });
  const submissions = await prisma.submission.findMany({ where: { userId: req.user!.id, assignmentId: a.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, status: true, passedTests: true, totalTests: true, score: true, createdAt: true } });
  const cases = a.testCases as unknown as StoredTestCase[];
  res.json({
    ...a,
    testCases: cases.filter((c) => !c.hidden),
    hiddenTestCount: cases.filter((c) => c.hidden).length,
    code: draft?.code ?? a.starterCode,
    submissions,
  });
});

practiceRouter.put("/assignments/:id/draft", async (req, res) => {
  const { code } = parse(z.object({ code: z.string().max(64 * 1024) }), req.body);
  const a = await prisma.assignment.findUnique({ where: { id: String(req.params.id) } });
  if (!a) throw notFound();
  const d = await prisma.codeDraft.upsert({
    where: { userId_assignmentId: { userId: req.user!.id, assignmentId: a.id } },
    create: { userId: req.user!.id, assignmentId: a.id, code },
    update: { code },
  });
  res.json({ savedAt: d.updatedAt });
});

/** Free-form run (playground / "Run" button) with custom stdin. */
practiceRouter.post("/run", runLimiter, async (req, res) => {
  const body = parse(z.object({ language: z.enum(["cpp", "csharp", "javascript", "typescript"]), code: z.string().min(1).max(64 * 1024), stdin: z.string().max(16 * 1024).default("") }), req.body);
  const r = await runCode(body.language, body.code, [{ input: body.stdin, expected: "" }], 3000);
  const t = r.results[0];
  res.json({ compileError: r.compileError, stdout: t?.stdout ?? "", stderr: t?.stderr ?? "", exitCode: t?.exitCode ?? null, timedOut: t?.verdict === "TIME_LIMIT", durationMs: r.durationMs });
});

practiceRouter.post("/assignments/:id/submit", runLimiter, async (req, res) => {
  const { code } = parse(z.object({ code: z.string().min(1).max(64 * 1024) }), req.body);
  const a = await prisma.assignment.findUnique({ where: { id: String(req.params.id) }, include: { course: true } });
  if (!a) throw notFound();
  if (!runnable(a.language) && a.language !== "html") throw badRequest("NOT_RUNNABLE");
  const plan = await getEffectivePlan(req.user!.id);
  if (!canAccessCourse(plan, a.course) || (a.isAdvanced && !plan.advancedPractice)) throw paymentRequired("PLAN_UPGRADE_REQUIRED");
  if (plan.weeklyPracticeLimit !== null) {
    const used = await weeklyUsage(req.user!.id);
    if (!used.includes(a.id) && used.length >= plan.weeklyPracticeLimit) throw new HttpError(402, "WEEKLY_PRACTICE_LIMIT", `FREE plan allows ${plan.weeklyPracticeLimit} practice tasks per week`);
  }
  await prisma.codeDraft.upsert({
    where: { userId_assignmentId: { userId: req.user!.id, assignmentId: a.id } },
    create: { userId: req.user!.id, assignmentId: a.id, code },
    update: { code },
  });
  const cases = a.testCases as unknown as StoredTestCase[];
  const g = a.language === "html" ? gradeHtml(code, cases) : await grade(a.language as RunnerLanguage, code, cases);
  const score = g.total ? Math.round((g.passed / g.total) * a.points) : 0;
  const sub = await prisma.submission.create({
    data: { userId: req.user!.id, assignmentId: a.id, language: a.language, code, status: g.status, passedTests: g.passed, totalTests: g.total, score, details: g.details },
  });
  if (g.status === "ACCEPTED") {
    await touchStreak(req.user!.id);
    await grantAchievement(req.user!.id, "FIRST_ACCEPTED");
    const n = await prisma.submission.findMany({ where: { userId: req.user!.id, status: "ACCEPTED" }, distinct: ["assignmentId"], select: { id: true } });
    if (n.length >= 10) await grantAchievement(req.user!.id, "TEN_ACCEPTED");
    await refreshEnrollment(req.user!.id, a.courseId);
  }
  res.json(sub);
});

practiceRouter.get("/submissions", async (req, res) => {
  const list = await prisma.submission.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, status: true, passedTests: true, totalTests: true, score: true, language: true, createdAt: true, assignment: { select: { id: true, titleRu: true, titleTg: true } }, olympiadProblem: { select: { titleRu: true, titleTg: true } }, feedback: { select: { message: true, rating: true, createdAt: true } } },
  });
  res.json(list);
});
