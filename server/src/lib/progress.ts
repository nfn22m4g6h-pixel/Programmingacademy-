import type { Course } from "@prisma/client";
import { prisma } from "./db.js";
import type { PlanDef } from "./plans.js";
import { grantAchievement } from "./achievements.js";
import { notify } from "./notify.js";

export const canAccessCourse = (plan: PlanDef, course: Pick<Course, "requiredPlan">) => course.requiredPlan === "FREE" || plan.fullCourses;

/** Verified completion = every lesson completed + every final test passed + every final project accepted. */
export async function courseCompletion(userId: string, courseId: string) {
  const [lessons, done, finalTests, finalProjects] = await Promise.all([
    prisma.lesson.count({ where: { courseId } }),
    prisma.lessonProgress.count({ where: { userId, lesson: { courseId } } }),
    prisma.test.findMany({ where: { courseId, isFinal: true }, select: { id: true } }),
    prisma.assignment.findMany({ where: { courseId, isFinalProject: true }, select: { id: true } }),
  ]);
  const passedTests = await prisma.testResult.findMany({ where: { userId, passed: true, testId: { in: finalTests.map((t) => t.id) } }, distinct: ["testId"], select: { testId: true } });
  const accepted = await prisma.submission.findMany({ where: { userId, status: "ACCEPTED", assignmentId: { in: finalProjects.map((a) => a.id) } }, distinct: ["assignmentId"], select: { assignmentId: true } });
  const lessonsPct = lessons ? done / lessons : 1;
  const steps = lessons + finalTests.length + finalProjects.length;
  const doneSteps = done + passedTests.length + accepted.length;
  return {
    lessonsTotal: lessons,
    lessonsDone: done,
    finalTestsTotal: finalTests.length,
    finalTestsPassed: passedTests.length,
    finalProjectsTotal: finalProjects.length,
    finalProjectsAccepted: accepted.length,
    progressPct: steps ? Math.round((doneSteps / steps) * 100) : 0,
    complete: lessonsPct === 1 && passedTests.length === finalTests.length && accepted.length === finalProjects.length && lessons > 0,
  };
}

export async function refreshEnrollment(userId: string, courseId: string) {
  const c = await courseCompletion(userId, courseId);
  const enr = await prisma.enrollment.upsert({
    where: { userId_courseId: { userId, courseId } },
    create: { userId, courseId, progressPct: c.progressPct },
    update: { progressPct: c.progressPct },
  });
  if (c.complete && !enr.completedAt) {
    await prisma.enrollment.update({ where: { id: enr.id }, data: { completedAt: new Date() } });
    await grantAchievement(userId, "COURSE_COMPLETE");
    await notify(userId, "COURSE_COMPLETE", {
      titleRu: "Курс завершён!",
      titleTg: "Курс анҷом ёфт!",
      bodyRu: "Поздравляем! Теперь вы можете получить сертификат.",
      bodyTg: "Табрик! Акнун шумо метавонед сертификат гиред.",
    }, "/certificates");
  }
  return c;
}
