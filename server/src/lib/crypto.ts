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

/** AES-256-GCM for secrets stored in the database (key derived from SESSION_SECRET). */
const secretKey = () => crypto.createHash("sha256").update(`settings:${config.SESSION_SECRET}`).digest();
export function encryptSecret(plain: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}
export function decryptSecret(stored: string) {
  const [v, iv, tag, data] = stored.split(":");
  if (v !== "v1") throw new Error("unknown secret format");
  const d = crypto.createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}
