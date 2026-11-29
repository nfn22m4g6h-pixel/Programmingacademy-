import { parsePhoneNumberFromString } from "libphonenumber-js";

/** Normalises to E.164. Bare 9-digit numbers are treated as Tajikistan (+992). */
export function normalizePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "");
  const candidate = /^\d{9}$/.test(cleaned) ? `+992${cleaned}` : cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
  const parsed = parsePhoneNumberFromString(candidate);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}
