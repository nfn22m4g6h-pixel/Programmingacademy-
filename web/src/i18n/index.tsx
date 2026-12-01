import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ru, type Dict } from "./ru";
import { tg } from "./tg";
import type { Locale } from "../lib/types";
import { ApiError } from "../lib/api";

const dicts: Record<Locale, Dict> = { ru, tg };
export type TKey = keyof Dict;

interface I18n {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (k: TKey) => string;
  /** pick localized field: pick(obj, "title") → obj.titleRu / obj.titleTg */
  pick: (o: object | null | undefined, field: string) => string;
  errMsg: (e: unknown) => string;
}
const Ctx = createContext<I18n>(null as unknown as I18n);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try { return (localStorage.getItem("pa-locale") as Locale) || "ru"; } catch { return "ru"; }
  });
  useEffect(() => {
    document.documentElement.lang = locale;
    try { localStorage.setItem("pa-locale", locale); } catch { /* ignore */ }
  }, [locale]);
  const t = useCallback((k: TKey) => dicts[locale][k] ?? ru[k] ?? k, [locale]);
  const pick = useCallback((o: object | null | undefined, field: string) => {
    if (!o) return "";
    const rec = o as Record<string, unknown>;
    return String(rec[field + (locale === "tg" ? "Tg" : "Ru")] ?? rec[field + "Ru"] ?? "");
  }, [locale]);
  const errMsg = useCallback((e: unknown) => {
    if (e instanceof ApiError) {
      const k = `err.${e.code}` as TKey;
      return k in ru ? t(k) : e.message;
    }
    return t("common.error");
  }, [t]);
  const value = useMemo(() => ({ locale, setLocale: setLocaleState, t, pick, errMsg }), [locale, t, pick, errMsg]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
