import type { NextFunction, Request, Response } from "express";
import type { RoleKey } from "@prisma/client";
import { prisma } from "../lib/db.js";
import { randomToken, sha256 } from "../lib/crypto.js";
import { forbidden, unauthorized } from "../lib/errors.js";
import { cookieSecure } from "../config.js";

export const SESSION_COOKIE = "pa_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; role: RoleKey; phone: string; sessionId: string };
    }
  }
}

export async function createSession(req: Request, res: Response, userId: string) {
  const token = randomToken(32);
  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ip: req.ip,
      userAgent: req.get("user-agent")?.slice(0, 300),
    },
  });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
  return session;
}

export async function destroySession(req: Request, res: Response) {
  if (req.user) await prisma.session.update({ where: { id: req.user.sessionId }, data: { revokedAt: new Date() } });
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

/** Attaches req.user when a valid session cookie is present. Never throws. */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token === "string" && token.length > 10) {
    const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: { role: true } } } });
    if (s && !s.revokedAt && s.expiresAt > new Date() && s.user.isActive) {
      req.user = { id: s.user.id, role: s.user.role.key, phone: s.user.phone, sessionId: s.id };
    }
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  next();
}

export const requireRole =
  (...roles: RoleKey[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden("ROLE_FORBIDDEN"));
    next();
  };
