import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { ACHIEVEMENTS, COURSES } from "./seed-data.js";
import { EXTRA } from "./seed-data-extra.js";
import { QUIZ_EXTRA } from "./seed-quiz-extra.js";

const prisma = new PrismaClient();
const isProd = process.env.NODE_ENV === "production";
const code = (n: number) => crypto.randomBytes(n).toString("hex").toUpperCase().slice(0, n);

async function main() {
  for (const [key, description] of [["STUDENT", "Student"], ["TEACHER", "Teacher"], ["ADMIN", "Administrator"]] as const) {
    await prisma.role.upsert({ where: { key }, create: { key, description }, update: {} });
  }
  for (const a of ACHIEVEMENTS) await prisma.achievement.upsert({ where: { key: a.key }, create: a, update: a });

  // Staff accounts. In production credentials MUST come from env.
  const adminPhone = process.env.ADMIN_PHONE ?? (isProd ? null : "+992900000001");
  const adminPass = process.env.ADMIN_PASSWORD ?? (isProd ? null : "Admin12345");
  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.key, r.id]));
  let teacherId: string | undefined;
  if (adminPhone && adminPass) {
    await prisma.user.upsert({
      where: { phone: adminPhone },
      update: {},
      create: { phone: adminPhone, passwordHash: await bcrypt.hash(adminPass, 12), roleId: roles.ADMIN, phoneVerifiedAt: new Date(), referralCode: code(8), profile: { create: { firstName: "Admin", lastName: "PA", portfolioSlug: `admin-${code(4).toLowerCase()}`, portfolioPublic: false } } },
    });
  }
  if (!isProd) {
    const t = await prisma.user.upsert({
      where: { phone: "+992900000002" },
      update: {},
      create: { phone: "+992900000002", passwordHash: await bcrypt.hash("Teacher12345", 12), roleId: roles.TEACHER, phoneVerifiedAt: new Date(), referralCode: code(8), profile: { create: { firstName: "Фарзона", lastName: "Каримова", portfolioSlug: `teacher-${code(4).toLowerCase()}` } } },
    });
    teacherId = t.id;
  }

  for (const [i, c] of COURSES.entries()) {
    const course = await prisma.course.upsert({
      where: { slug: c.slug },
      update: { titleRu: c.ru, titleTg: c.tg, descriptionRu: c.descRu, descriptionTg: c.descTg, order: i, requiredPlan: c.plan, accentColor: c.color },
      create: { slug: c.slug, track: c.track, level: c.level, titleRu: c.ru, titleTg: c.tg, descriptionRu: c.descRu, descriptionTg: c.descTg, order: i, requiredPlan: c.plan, accentColor: c.color, teacherId },
    });
    const existing = await prisma.lesson.count({ where: { courseId: course.id } });
    if (existing === 0) {
      const lessonIds: string[] = [];
      for (const [j, l] of c.lessons.entries()) {
        const lesson = await prisma.lesson.create({
          data: { courseId: course.id, order: j + 1, titleRu: l.ru, titleTg: l.tg, contentRu: l.bodyRu, contentTg: l.bodyTg, exampleCode: l.code ?? null, language: c.lang, isPreview: j === 0, durationMin: l.min ?? 20 },
        });
        lessonIds.push(lesson.id);
      }
      for (const [k, t] of c.tasks.entries()) {
        await prisma.assignment.create({
          data: { courseId: course.id, lessonId: t.final ? null : lessonIds[Math.min(k + 1, lessonIds.length - 1)], titleRu: t.ru, titleTg: t.tg, descriptionRu: t.descRu, descriptionTg: t.descTg, language: c.lang, starterCode: t.starter, testCases: t.tests.map((x) => ({ ...x, hidden: Boolean(x.hidden) })), points: t.points ?? 10, isFinalProject: Boolean(t.final), isAdvanced: Boolean(t.advanced) },
        });
      }
      await prisma.test.create({ data: { courseId: course.id, lessonId: lessonIds[1], titleRu: `Мини-тест: ${c.ru}`, titleTg: `Санҷиши хурд: ${c.tg}`, questions: c.quiz as object[], passingScore: 50, isBasic: true } });
      await prisma.test.create({ data: { courseId: course.id, titleRu: `Итоговый тест: ${c.ru}`, titleTg: `Санҷиши ниҳоӣ: ${c.tg}`, questions: c.final as object[], passingScore: 70, isFinal: true, isBasic: c.plan === "FREE" } });
    }
    // Extended quizzes: refresh seeded mini/final tests when the full question set is longer (admin-edited tests with more questions are left alone).
    const qx = QUIZ_EXTRA[c.slug];
    if (qx) {
      for (const [title, questions] of [[`Мини-тест: ${c.ru}`, [...c.quiz, ...qx.quiz]], [`Итоговый тест: ${c.ru}`, [...c.final, ...qx.final]]] as const) {
        const test = await prisma.test.findFirst({ where: { courseId: course.id, titleRu: title } });
        if (test && (test.questions as unknown[]).length < questions.length) await prisma.test.update({ where: { id: test.id }, data: { questions: questions as object[] } });
      }
    }
    // Additive curriculum: append extra lessons after the base ones and add missing tasks (safe to re-run).
    const extra = EXTRA[c.slug];
    if (extra) {
      for (const [j, l] of extra.lessons.entries()) {
        const order = c.lessons.length + j + 1;
        await prisma.lesson.upsert({
          where: { courseId_order: { courseId: course.id, order } },
          update: {},
          create: { courseId: course.id, order, titleRu: l.ru, titleTg: l.tg, contentRu: l.bodyRu, contentTg: l.bodyTg, exampleCode: l.code ?? null, language: c.lang, durationMin: l.min ?? 20 },
        });
      }
      for (const [k, t] of extra.tasks.entries()) {
        if (await prisma.assignment.findFirst({ where: { courseId: course.id, titleRu: t.ru } })) continue;
        const lesson = await prisma.lesson.findUnique({ where: { courseId_order: { courseId: course.id, order: c.lessons.length + Math.min(k + 1, extra.lessons.length) } } });
        await prisma.assignment.create({
          data: { courseId: course.id, lessonId: lesson?.id ?? null, titleRu: t.ru, titleTg: t.tg, descriptionRu: t.descRu, descriptionTg: t.descTg, language: c.lang, starterCode: t.starter, testCases: t.tests.map((x) => ({ ...x, hidden: Boolean(x.hidden) })), points: t.points ?? 10, isAdvanced: Boolean(t.advanced) },
        });
      }
    }
  }

  // Olympiads
  const now = Date.now();
  const live = await prisma.olympiad.upsert({
    where: { slug: "pa-cpp-open-2026" },
    update: {},
    create: {
      slug: "pa-cpp-open-2026", titleRu: "PA International C++ Open 2026", titleTg: "PA International C++ Open 2026",
      descriptionRu: "Открытая олимпиада по C++. 2 задачи, 90 минут с момента старта. Баллы за каждый пройденный тест.",
      descriptionTg: "Олимпиадаи кушод аз C++. 2 масъала, 90 дақиқа аз лаҳзаи оғоз. Хол барои ҳар як санҷиши гузашта.",
      language: "cpp", startsAt: new Date(now - 3600_000), endsAt: new Date(now + 30 * 86_400_000), durationMin: 90,
    },
  });
  if ((await prisma.olympiadProblem.count({ where: { olympiadId: live.id } })) === 0) {
    await prisma.olympiadProblem.createMany({
      data: [
        { olympiadId: live.id, order: 1, points: 100, titleRu: "A. Сумма цифр", titleTg: "A. Ҷамъи рақамҳо", statementRu: "Дано натуральное число n (n ≤ 10^18). Выведите сумму его цифр.", statementTg: "Адади натуралии n дода шудааст (n ≤ 10^18). Ҷамъи рақамҳои онро чоп кунед.", starterCode: "#include <iostream>\nusing namespace std;\nint main() {\n    \n}\n",
          testCases: [{ input: "123", expected: "6" }, { input: "9", expected: "9", hidden: false }, { input: "1000000000000000000", expected: "1", hidden: true }, { input: "987654321987654321", expected: "90", hidden: true }] },
        { olympiadId: live.id, order: 2, points: 100, titleRu: "B. Простые числа", titleTg: "B. Ададҳои содда", statementRu: "Дано n (2 ≤ n ≤ 10^6). Выведите количество простых чисел от 1 до n.", statementTg: "n дода шудааст (2 ≤ n ≤ 10^6). Миқдори ададҳои соддаро аз 1 то n чоп кунед.", starterCode: "#include <iostream>\nusing namespace std;\nint main() {\n    \n}\n",
          testCases: [{ input: "10", expected: "4" }, { input: "2", expected: "1", hidden: true }, { input: "1000000", expected: "78498", hidden: true }] },
      ],
    });
  }
  await prisma.olympiad.upsert({
    where: { slug: "pa-csharp-cup-2027" },
    update: {},
    create: { slug: "pa-csharp-cup-2027", titleRu: "PA C# Cup 2027", titleTg: "PA C# Cup 2027", descriptionRu: "Командный кубок по C#. Регистрация скоро откроется.", descriptionTg: "Ҷоми C#. Бақайдгирӣ ба наздикӣ кушода мешавад.", language: "csharp", startsAt: new Date(now + 45 * 86_400_000), endsAt: new Date(now + 46 * 86_400_000), durationMin: 180 },
  });

  if (!isProd) {
    await prisma.promoCode.upsert({ where: { code: "WELCOME20" }, update: {}, create: { code: "WELCOME20", discountPercent: 20, maxUses: 1000 } });
  }
  console.log("Seed complete.", !isProd ? "Dev logins: admin +992900000001 / Admin12345, teacher +992900000002 / Teacher12345" : "");
}

main().finally(() => prisma.$disconnect());
