import { prisma } from "./db.js";
import { notify } from "./notify.js";

export async function grantAchievement(userId: string, key: string) {
  const a = await prisma.achievement.findUnique({ where: { key } });
  if (!a) return;
  const exists = await prisma.userAchievement.findUnique({ where: { userId_achievementId: { userId, achievementId: a.id } } });
  if (exists) return;
  await prisma.userAchievement.create({ data: { userId, achievementId: a.id } });
  await notify(userId, "ACHIEVEMENT", {
    titleRu: `Новое достижение: ${a.titleRu}`,
    titleTg: `Дастоварди нав: ${a.titleTg}`,
    bodyRu: a.descRu,
    bodyTg: a.descTg,
  }, "/achievements");
}

/** Updates daily study streak (UTC days). */
export async function touchStreak(userId: string) {
  const p = await prisma.profile.findUnique({ where: { userId } });
  if (!p) return;
  const today = new Date(new Date().toISOString().slice(0, 10));
  const last = p.lastActiveDate ? new Date(p.lastActiveDate.toISOString().slice(0, 10)) : null;
  if (last && last.getTime() === today.getTime()) return;
  const yesterday = new Date(today.getTime() - 86_400_000);
  const streak = last && last.getTime() === yesterday.getTime() ? p.streakCount + 1 : 1;
  await prisma.profile.update({ where: { userId }, data: { streakCount: streak, longestStreak: Math.max(streak, p.longestStreak), lastActiveDate: today } });
  if (streak >= 7) await grantAchievement(userId, "STREAK_7");
  if (streak >= 30) await grantAchievement(userId, "STREAK_30");
}
