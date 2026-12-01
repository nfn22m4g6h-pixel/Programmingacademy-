import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { runLimiter } from "../../middleware/security.js";
import { parse } from "../../lib/validate.js";
import { grade, type StoredTestCase } from "../../lib/runner.js";
import { badRequest, forbidden, notFound } from "../../lib/errors.js";
import { grantAchievement } from "../../lib/achievements.js";

export const olympiadRouter = Router();

const phase = (o: { startsAt: Date; endsAt: Date }, now = new Date()) => (now < o.startsAt ? "UPCOMING" : now > o.endsAt ? "ENDED" : "LIVE");
const deadline = (o: { endsAt: Date; durationMin: number }, startedAt: Date) => new Date(Math.min(o.endsAt.getTime(), startedAt.getTime() + o.durationMin * 60_000));

olympiadRouter.get("/", async (_req, res) => {
  const list = await prisma.olympiad.findMany({ where: { isPublished: true }, orderBy: { startsAt: "desc" }, include: { _count: { select: { participants: true, problems: true } } } });
  res.json(list.map((o) => ({ ...o, phase: phase(o) })));
});

olympiadRouter.get("/:slug", requireAuth, async (req, res) => {
  const o = await prisma.olympiad.findUnique({ where: { slug: String(req.params.slug) }, include: { problems: { orderBy: { order: "asc" } }, _count: { select: { participants: true } } } });
  if (!o || !o.isPublished) throw notFound();
  const me = await prisma.olympiadParticipant.findUnique({ where: { olympiadId_userId: { olympiadId: o.id, userId: req.user!.id } } });
  const ph = phase(o);
  const showProblems = ph === "ENDED" || (me && ph === "LIVE");
  const problems = showProblems
    ? o.problems.map((p) => ({ id: p.id, order: p.order, titleRu: p.titleRu, titleTg: p.titleTg, statementRu: p.statementRu, statementTg: p.statementTg, points: p.points, starterCode: p.starterCode, examples: (p.testCases as unknown as StoredTestCase[]).filter((t) => !t.hidden) }))
    : [];
  res.json({
    ...o,
    problems,
    phase: ph,
    me: me ? { ...me, deadline: deadline(o, me.startedAt) } : null,
    serverTime: new Date(),
  });
});

olympiadRouter.post("/:slug/join", requireAuth, async (req, res) => {
  const o = await prisma.olympiad.findUnique({ where: { slug: String(req.params.slug) } });
  if (!o || !o.isPublished) throw notFound();
  if (phase(o) !== "LIVE") throw badRequest("OLYMPIAD_NOT_LIVE");
  const p = await prisma.olympiadParticipant.upsert({
    where: { olympiadId_userId: { olympiadId: o.id, userId: req.user!.id } },
    create: { olympiadId: o.id, userId: req.user!.id },
    update: {},
  });
  await grantAchievement(req.user!.id, "OLYMPIAD_PARTICIPANT");
  res.json(p);
});

olympiadRouter.post("/:slug/problems/:problemId/submit", requireAuth, runLimiter, async (req, res) => {
  const { code } = parse(z.object({ code: z.string().min(1).max(64 * 1024) }), req.body);
  const o = await prisma.olympiad.findUnique({ where: { slug: String(req.params.slug) } });
  if (!o) throw notFound();
  const prob = await prisma.olympiadProblem.findUnique({ where: { id: String(req.params.problemId) } });
  if (!prob || prob.olympiadId !== o.id) throw notFound();
  const me = await prisma.olympiadParticipant.findUnique({ where: { olympiadId_userId: { olympiadId: o.id, userId: req.user!.id } } });
  if (!me) throw forbidden("NOT_JOINED");
  const now = new Date();
  if (me.finishedAt || now > deadline(o, me.startedAt)) throw forbidden("TIME_IS_UP");
  if (o.language !== "cpp" && o.language !== "csharp") throw badRequest("NOT_RUNNABLE");

  const g = await grade(o.language, code, prob.testCases as unknown as StoredTestCase[]);
  const score = g.total ? Math.round((g.passed / g.total) * prob.points) : 0;
  const sub = await prisma.submission.create({
    data: { userId: req.user!.id, olympiadProblemId: prob.id, language: o.language, code, status: g.status, passedTests: g.passed, totalTests: g.total, score, details: g.details },
  });
  const best = (me.bestScores as Record<string, number>) ?? {};
  if (score > (best[prob.id] ?? 0)) {
    best[prob.id] = score;
    const total = Object.values(best).reduce((a, b) => a + b, 0);
    await prisma.olympiadParticipant.update({
      where: { id: me.id },
      data: { bestScores: best, totalScore: total, penaltySec: Math.round((now.getTime() - me.startedAt.getTime()) / 1000) },
    });
  }
  res.json(sub);
});

olympiadRouter.post("/:slug/finish", requireAuth, async (req, res) => {
  const o = await prisma.olympiad.findUnique({ where: { slug: String(req.params.slug) } });
  if (!o) throw notFound();
  const r = await prisma.olympiadParticipant.updateMany({ where: { olympiadId: o.id, userId: req.user!.id, finishedAt: null }, data: { finishedAt: new Date() } });
  res.json({ ok: r.count === 1 });
});

olympiadRouter.get("/:slug/leaderboard", async (req, res) => {
  const o = await prisma.olympiad.findUnique({ where: { slug: String(req.params.slug) } });
  if (!o) throw notFound();
  const rows = await prisma.olympiadParticipant.findMany({
    where: { olympiadId: o.id },
    orderBy: [{ totalScore: "desc" }, { penaltySec: "asc" }, { startedAt: "asc" }],
    take: 200,
    include: { user: { select: { profile: { select: { firstName: true, lastName: true, city: true } } } } },
  });
  res.json(rows.map((r, i) => ({ rank: i + 1, name: `${r.user.profile?.firstName ?? ""} ${r.user.profile?.lastName?.[0] ?? ""}.`, city: r.user.profile?.city, totalScore: r.totalScore, penaltySec: r.penaltySec, isMe: req.user?.id === r.userId })));
});

/** Admin: finalize results and issue digital diplomas (places 1–3) and participation diplomas (score > 0). */
export async function finalizeOlympiad(olympiadId: string) {
  const o = await prisma.olympiad.findUniqueOrThrow({ where: { id: olympiadId } });
  if (phase(o) !== "ENDED") throw badRequest("OLYMPIAD_NOT_ENDED");
  const rows = await prisma.olympiadParticipant.findMany({ where: { olympiadId, totalScore: { gt: 0 } }, orderBy: [{ totalScore: "desc" }, { penaltySec: "asc" }], include: { user: { include: { profile: true } } } });
  const { issueCertificate } = await import("../certificates/service.js");
  let issued = 0;
  for (const [i, r] of rows.entries()) {
    const place = i < 3 ? i + 1 : null;
    const c = await issueCertificate({
      kind: "OLYMPIAD_DIPLOMA",
      userId: r.userId,
      olympiadId,
      studentName: `${r.user.profile?.firstName ?? ""} ${r.user.profile?.lastName ?? ""}`.trim(),
      titleRu: o.titleRu,
      titleTg: o.titleTg,
      placeRank: place,
    });
    if (c.created) issued++;
  }
  await prisma.olympiad.update({ where: { id: olympiadId }, data: { resultsFinal: true } });
  return { issued, ranked: rows.length };
}
