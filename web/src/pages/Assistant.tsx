import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { Container } from "../components/Layout";
import { ErrorBox, LockedCard, Markdown, Notice, PageHeader, PageLoader, Spinner } from "../components/ui";
import { CodeEditor, type EditorLang } from "../components/CodeEditor";

const ACTIONS = ["explain_code", "explain_error", "review", "exercise", "algorithm", "solution", "chat"] as const;

export default function Assistant() {
  const { t, locale } = useI18n();
  const [params] = useSearchParams();
  const status = useAsync(() => api.get<{ configured: boolean; usedToday: number; dailyLimit: number; model: string }>("/ai/status"));
  const [action, setAction] = useState<(typeof ACTIONS)[number]>((params.get("action") as "chat") || "explain_code");
  const [language, setLanguage] = useState<EditorLang>((params.get("language") as EditorLang) || "cpp");
  const [message, setMessage] = useState("");
  const [code, setCode] = useState(params.get("code") ?? "");
  const [error, setError] = useState(params.get("error") ?? "");
  const [history, setHistory] = useState<{ q: string; a: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (status.loading) return <PageLoader />;
  const s = status.data;
  const ask = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post<{ answer: string; usedToday: number; dailyLimit: number }>("/ai/assistant", { action, message, code: code || undefined, error: error || undefined, language, locale });
      setHistory([{ q: `${t(`ai.${action}` as TKey)}${message ? `: ${message}` : ""}`, a: r.answer }, ...history]);
      status.setData(s ? { ...s, usedToday: r.usedToday } : s);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container>
      <PageHeader eyebrow="PA" title={t("ai.title")} subtitle={t("ai.subtitle")} actions={s && s.dailyLimit > 0 ? <span className="badge bg-navy-50 px-3 py-1.5 dark:bg-navy-800">{t("ai.usage")}: {s.usedToday}/{s.dailyLimit}</span> : undefined} />
      {status.error instanceof ApiError && <ErrorBox error={status.error} />}
      {s && s.dailyLimit === 0 ? <LockedCard text={t("ai.needPlan")} /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            {s && !s.configured && <Notice tone="warn">{t("ai.notConfigured")}</Notice>}
            <div className="flex flex-wrap gap-2">
              {ACTIONS.map((a) => <button key={a} onClick={() => setAction(a)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${action === a ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "bg-white ring-1 ring-navy-100 hover:ring-gold-500 dark:bg-navy-900 dark:ring-navy-700"}`}>{t(`ai.${a}` as TKey)}</button>)}
            </div>
            <textarea className="input h-24" placeholder={t("ai.message")} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} />
            <div>
              <div className="mb-1.5 flex items-center justify-between"><span className="label mb-0">{t("ai.code")}</span>
                <select className="input w-auto py-1 text-xs" value={language} onChange={(e) => setLanguage(e.target.value as EditorLang)}>
                  {["cpp", "csharp", "javascript", "typescript", "html", "css"].map((l) => <option key={l}>{l}</option>)}
                </select></div>
              <CodeEditor value={code} onChange={setCode} language={language} height="220px" />
            </div>
            {(action === "explain_error" || error) && <textarea className="input h-24 font-mono text-xs" placeholder={t("ai.error")} value={error} onChange={(e) => setError(e.target.value)} />}
            <ErrorBox error={err} />
            <button className="btn-gold w-full py-3" onClick={ask} disabled={busy || (!message && !code && !error)}>{busy ? <><Spinner /> {t("ai.thinking")}</> : `✨ ${t("ai.ask")}`}</button>
          </div>
          <div className="space-y-4">
            {history.length === 0 && <div className="card grid min-h-80 place-items-center p-8 text-center"><div><div className="text-5xl">🤖</div><p className="mt-3 muted">{t("home.f4d")}</p></div></div>}
            {history.map((h, i) => (
              <div key={i} className="card p-5 animate-fade-up">
                <div className="mb-3 text-sm font-semibold text-gold-600">{h.q}</div>
                <Markdown text={h.a} />
              </div>
            ))}
          </div>
        </div>
      )}
    </Container>
  );
}
