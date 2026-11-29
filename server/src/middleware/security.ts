import type { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { config } from "../config.js";
const skipInTests = () => config.NODE_ENV === "test";
import { forbidden } from "../lib/errors.js";

/** CSRF defence in depth (cookies are SameSite=Lax): state-changing requests must come from our web origin. */
export function originCheck(req: Request, _res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.path.startsWith("/api/payments/webhooks/")) return next(); // server-to-server, signature verified
  const origin = req.get("origin");
  if (origin && origin !== config.PUBLIC_WEB_URL && origin !== config.PUBLIC_API_URL) return next(forbidden("BAD_ORIGIN"));
  next();
}

const json = (code: string) => ({ error: { code, message: "Too many requests, try again later" } });
export const apiLimiter = rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false, message: json("RATE_LIMITED") });
export const authLimiter = rateLimit({ skip: skipInTests, windowMs: 15 * 60_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, message: json("RATE_LIMITED") });
export const otpLimiter = rateLimit({ skip: skipInTests, windowMs: 60 * 60_000, limit: 6, standardHeaders: "draft-8", legacyHeaders: false, message: json("OTP_RATE_LIMITED") });
export const runLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, message: json("RATE_LIMITED") });
