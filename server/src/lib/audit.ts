import type { Request } from "express";
import { prisma } from "./db.js";

export async function audit(req: Request | null, action: string, entity: string, entityId?: string | null, meta?: object) {
  await prisma.auditLog.create({
    data: {
      actorId: req?.user?.id ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      meta: meta ? (meta as object) : undefined,
      ip: req?.ip ?? null,
    },
  });
}
