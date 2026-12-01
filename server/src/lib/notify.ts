import { prisma } from "./db.js";

export async function notify(
  userId: string,
  type: string,
  t: { titleRu: string; titleTg: string; bodyRu: string; bodyTg: string },
  link?: string,
) {
  return prisma.notification.create({ data: { userId, type, link, ...t } });
}
