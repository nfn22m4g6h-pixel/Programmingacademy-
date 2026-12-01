import { config } from "../config.js";
import { prisma } from "./db.js";
import { decryptSecret, encryptSecret } from "./crypto.js";

/**
 * Integration settings an administrator can set from the admin panel (stored encrypted in the database).
 * Environment variables always take precedence, so server-level configuration keeps working as before.
 */
export const SETTING_KEYS = ["ANTHROPIC_API_KEY", "EMAIL_FROM", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

const envValue = (k: SettingKey) => {
  const v = (config as unknown as Record<string, unknown>)[k];
  return v === undefined || v === null || v === "" ? "" : String(v);
};

let cache: { at: number; values: Partial<Record<SettingKey, string>> } | null = null;
const TTL_MS = 10_000;

async function dbValues() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.values;
  const rows = await prisma.appSetting.findMany({ where: { key: { in: [...SETTING_KEYS] } } });
  const values: Partial<Record<SettingKey, string>> = {};
  for (const r of rows) {
    try { values[r.key as SettingKey] = decryptSecret(r.value); } catch { /* unreadable (e.g. SESSION_SECRET changed): ignore */ }
  }
  cache = { at: Date.now(), values };
  return values;
}

export async function getSetting(k: SettingKey): Promise<{ value: string; source: "env" | "admin" | null }> {
  const e = envValue(k);
  // SMTP_PORT always has an env default; only treat it as set when SMTP itself comes from env.
  if (e && !(k === "SMTP_PORT" && !envValue("SMTP_HOST"))) return { value: e, source: "env" };
  const d = (await dbValues())[k];
  return d ? { value: d, source: "admin" } : { value: "", source: null };
}

export async function setSettings(values: Partial<Record<SettingKey, string | null>>, actorId: string) {
  for (const [k, v] of Object.entries(values) as [SettingKey, string | null | undefined][]) {
    if (v === undefined) continue;
    if (v === null || v === "") await prisma.appSetting.deleteMany({ where: { key: k } });
    else await prisma.appSetting.upsert({ where: { key: k }, create: { key: k, value: encryptSecret(v), updatedById: actorId }, update: { value: encryptSecret(v), updatedById: actorId } });
  }
  cache = null;
}
