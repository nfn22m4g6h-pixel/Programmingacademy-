import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { normalizePhone } from "../../lib/phone.js";
import { badRequest, forbidden, notFound, paymentRequired } from "../../lib/errors.js";
import { notify } from "../../lib/notify.js";
import { audit } from "../../lib/audit.js";

/** Teacher dashboard: teachers/admins, and BUSINESS plan owners (for their group). */
export const teacherRouter = Router();
teacherRouter.use(requireAuth);

async function myGroup(userId: string) {
  return prisma.group.findFirst({ where: { ownerId: userId }, include: { subscription: true, members: { include: { user: { include: { profile: true } } } } } });
}

async function assertCanTeach(userId: string, role: string) {
  if (role === "TEACHER" || role === "ADMIN") return;
  const plan = await getEffectivePlan(userId);
  if (!plan.teacherDashboard) throw paymentRequired("PLAN_UPGRADE_REQUIRED", "Teacher dashboard requires BUSINESS");
}

/** Students visible to the caller: group members (business owner) or all students (teacher/admin). */
async function visibleStudentIds(userId: string, role: string) {
  if (role === "TEACHER" || role === "ADMIN") return null;
  const g = await myGroup(userId);
  return g ? g.members.map((m) => m.userId) : [];
}

teacherRouter.get("/group", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const g = await myGroup(req.user!.id);
  if (!g) return res.json(null);
  res.json({ id: g.id, name: g.name, maxSeats: g.maxSeats, subscription: g.subscription, members: g.members.map((m) => ({ userId: m.userId, phone: m.user.phone, name: `${m.user.profile?.firstName} ${m.user.profile?.lastName}`, joinedAt: m.joinedAt })) });
});

teacherRouter.post("/group", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const { name } = parse(z.object({ name: z.string().trim().min(2).max(80) }), req.body);
  const g = await myGroup(req.user!.id);
  res.json(g ? await prisma.group.update({ where: { id: g.id }, data: { name } }) : await prisma.group.create({ data: { ownerId: req.user!.id, name } }));
});

teacherRouter.post("/group/members", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const { phone } = parse(z.object({ phone: z.string() }), req.body);
  const e164 = normalizePhone(phone);
  if (!e164) throw badRequest("INVALID_PHONE");
  const g = await myGroup(req.user!.id);
  if (!g) throw badRequest("NO_GROUP");
  if (g.members.length >= g.maxSeats) throw badRequest("GROUP_FULL", `Maximum ${g.maxSeats} students`);
  const student = await prisma.user.findUnique({ where: { phone: e164 } });
  if (!student) throw notFound("STUDENT_NOT_FOUND");
  await prisma.groupMember.create({ data: { groupId: g.id, userId: student.id } });
  await notify(student.id, "GROUP_ADDED", { titleRu: "Вас добавили в группу", titleTg: "Шуморо ба гурӯҳ илова карданд", bodyRu: g.name, bodyTg: g.name });
  await audit(req, "group.member_add", "Group", g.id, { studentId: student.id });
  res.status(201).json({ ok: true });
});

teacherRouter.delete("/group/members/:userId", async (req, res) => {
  const g = await myGroup(req.user!.id);
  if (!g) throw notFound();
  await prisma.groupMember.deleteMany({ where: { groupId: g.id, userId: String(req.params.userId) } });
  res.json({ ok: true });
});

teacherRouter.get("/students", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const ids = await visibleStudentIds(req.user!.id, req.user!.role);
  const students = await prisma.user.findMany({
    where: { role: { key: "STUDENT" }, ...(ids ? { id: { in: ids } } : {}) },
    take: 200,
    orderBy: { createdAt: "desc" },
    include: { profile: true, enrollments: { include: { course: { select: { titleRu: true, titleTg: true } } } }, _count: { select: { lessonProgress: true, submissions: true, certificates: true } } },
  });
  const accepted = await prisma.submission.groupBy({ by: ["userId"], where: { status: "ACCEPTED", userId: { in: students.map((s) => s.id) } }, _count: true });
  const acc = new Map(accepted.map((a) => [a.userId, a._count]));
  res.json(students.map((s) => ({
    id: s.id,
    name: `${s.profile?.firstName} ${s.profile?.lastName}`,
    phone: s.phone,
    streak: s.profile?.streakCount ?? 0,
    lessons: s._count.lessonProgress,
    submissions: s._count.submissions,
    accepted: acc.get(s.id) ?? 0,
    certificates: s._count.certificates,
    avgProgress: s.enrollments.length ? Math.round(s.enrollments.reduce((a, e) => a + e.progressPct, 0) / s.enrollments.length) : 0,
    enrollments: s.enrollments.map((e) => ({ titleRu: e.course.titleRu, titleTg: e.course.titleTg, progressPct: e.progressPct })),
  })));
});

teacherRouter.get("/submissions", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const ids = await visibleStudentIds(req.user!.id, req.user!.role);
  res.json(await prisma.submission.findMany({
    where: { assignmentId: { not: null }, ...(ids ? { userId: { in: ids } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, status: true, passedTests: true, totalTests: true, code: true, language: true, createdAt: true, userId: true, user: { select: { profile: { select: { firstName: true, lastName: true } } } }, assignment: { select: { titleRu: true, titleTg: true } }, feedback: { select: { id: true } } },
  }));
});

teacherRouter.post("/feedback", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const b = parse(z.object({ studentId: z.string(), submissionId: z.string().optional(), projectId: z.string().optional(), message: z.string().trim().min(2).max(4000), rating: z.number().int().min(1).max(5).optional() }), req.body);
  const ids = await visibleStudentIds(req.user!.id, req.user!.role);
  if (ids && !ids.includes(b.studentId)) throw forbidden("NOT_YOUR_STUDENT");
  const fb = await prisma.teacherFeedback.create({ data: { ...b, teacherId: req.user!.id } });
  await notify(b.studentId, "TEACHER_FEEDBACK", { titleRu: "Новый отзыв преподавателя", titleTg: "Шарҳи нави омӯзгор", bodyRu: b.message.slice(0, 140), bodyTg: b.message.slice(0, 140) }, "/feedback");
  res.status(201).json(fb);
});

teacherRouter.get("/reports/students.csv", async (req, res) => {
  await assertCanTeach(req.user!.id, req.user!.role);
  const ids = await visibleStudentIds(req.user!.id, req.user!.role);
  const students = await prisma.user.findMany({ where: { role: { key: "STUDENT" }, ...(ids ? { id: { in: ids } } : {}) }, include: { profile: true, _count: { select: { lessonProgress: true, submissions: true, certificates: true } } } });
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Name", "Phone", "Lessons", "Submissions", "Certificates", "Streak"].join(",")];
  for (const s of students) rows.push([esc(`${s.profile?.firstName} ${s.profile?.lastName}`), esc(s.phone), s._count.lessonProgress, s._count.submissions, s._count.certificates, s.profile?.streakCount ?? 0].join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="students-report.csv"');
  res.send("﻿" + rows.join("\n"));
});
