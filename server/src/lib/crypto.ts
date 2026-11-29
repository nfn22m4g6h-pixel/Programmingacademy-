import crypto from "node:crypto";
import { config } from "../config.js";

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const hmac = (v: string, key = config.SESSION_SECRET) => crypto.createHmac("sha256", key).update(v).digest("hex");
export const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};
/** Uppercase code without ambiguous chars (0/O, 1/I). */
export const humanCode = (len = 8) => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(len);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
};
export const numericCode = (len = 6) => crypto.randomInt(0, 10 ** len).toString().padStart(len, "0");
