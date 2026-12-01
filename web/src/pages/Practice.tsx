import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api, ApiError } from "../lib/api";
import { useAsync, fmtDateTime } from "../lib/hooks";
import { Container } from "../components/Layout";
import { ErrorBox, LockedCard, Markdown, PageHeader, PageLoader, Progress, Spinner, StatusBadge } from "../components/ui";
import { CodeEditor, type EditorLang } from "../components/CodeEditor";

interface ListItem { id: string; titleRu: string; titleTg: string; language: EditorLang; points: number; isFinalProject: boolean; isAdvanced: boolean; solved: boolean; locked: boolean; course: { slug: string; titleRu: string; titleTg: string; track: string } }

export function PracticeList() {
  const { t, pick } = useI18n();
  const { data, error, loading } = useAsync(() => api.get<{ weeklyLimit: number | null; weeklyUsed: number; items: ListItem[] }>("/practice/assignments"));
  if (loading) return <PageLoader />;
  if (!data) return <Container><ErrorBox error={error} /></Container>;
  const groups = new Map<string, ListItem[]>();
  for (const a of data.items) groups.set(a.course.slug, [...(groups.get(a.course.slug) ?? []), a]);
  return (
    <Container>
      <PageHeader eyebrow="PA" title={t("practice.title")} subtitle={t("home.f2d")} actions={<Link to="/playground" className="btn-outline">⌨ {t("nav.playground")}</Link>} />
      {data.weeklyLimit !== null && (
        <div className="card mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <div className="flex-1"><div className="text-sm font-semibold">{t("practice.weekly")}: {data.weeklyUsed} / {data.weeklyLimit}</div><Progress value={(data.weeklyUsed / data.weeklyLimit) * 100} className="mt-2" /></div>
          <Link to="/pricing" className="btn-gold">{t("common.upgrade")}</Link>
        </div>
      )}
      <div className="space-y-8">
        {[...groups.entries()].map(([slug, items]) => (
          <section key={slug}>
            <h2 className="mb-3 text-xl font-bold">{pick(items[0].course, "title")}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((a) => (
                <Link key={a.id} to={a.locked ? "/pricing" : `/practice/${a.id}`} className={`card card-hover flex items-start gap-3 p-4 ${a.locked ? "opacity-70" : ""}`}>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg text-sm ${a.solved ? "bg-emerald-500 text-white" : "bg-navy-50 dark:bg-navy-800"}`}>{a.locked ? "🔒" : a.solved ? "✓" : a.isFinalProject ? "🎯" : "</>"}</span>
                  <span className="flex-1">
                    <span className="block font-semibold">{pick(a, "title")}</span>
                    <span className="mt-1 flex flex-wrap gap-1 text-xs">
                      <span className="badge bg-navy-50 font-mono dark:bg-navy-800">{a.language}</span>
                      <span className="badge bg-navy-50 dark:bg-navy-800">{a.points} pts</span>
                      {a.isFinalProject && <span className="badge bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("course.finalProject")}</span>}
                      {a.isAdvanced && <span className="badge bg-navy-100 dark:bg-navy-700">{t("practice.advanced")}</span>}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Container>
  );
}

interface TestRes { index: number; verdict: string; hidden: boolean; input: string | null; expected: string | null; stdout: string | null; stderr: string }
interface Submission { id: string; status: string; passedTests: number; totalTests: number; score: number; createdAt: string; details?: { compileError: string | null; tests: TestRes[]; durationMs?: number } }
interface Task { id: string; titleRu: string; titleTg: string; descriptionRu: string; descriptionTg: string; language: EditorLang; points: number; code: string; isFinalProject: boolean; testCases: { input: string; expected: string }[]; hiddenTestCount: number; submissions: Submission[]; course: { slug: string; titleRu: string; titleTg: string } }

export function ResultPanel({ sub }: { sub: Submission }) {
  const { t } = useI18n();
  const nav = useNavigate();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={sub.status} label={t(`status.${sub.status}` as TKey)} />
        <span className="text-sm">{t("practice.passed")}: <b>{sub.passedTests}/{sub.totalTests}</b></span>
        {sub.details?.durationMs !== undefined && <span className="text-xs muted">{sub.details.durationMs} ms</span>}
      </div>
      {sub.details?.compileError && (
        <>
          <pre className="max-h-60 overflow-auto rounded-xl bg-red-950 p-3 font-mono text-xs text-red-100">{sub.details.compileError}</pre>
          <button className="btn-outline text-xs" onClick={() => nav(`/assistant?action=explain_error&error=${encodeURIComponent(sub.details!.compileError!.slice(0, 3000))}`)}>🤖 {t("practice.askAi")}</button>
        </>
      )}
      <div className="space-y-2">
        {sub.details?.tests.map((r) => (
          <details key={r.index} className="rounded-xl border border-navy-100 p-3 text-sm dark:border-navy-700" open={r.verdict !== "OK" && !r.hidden}>
            <summary className="flex cursor-pointer items-center gap-2"><StatusBadge status={r.verdict} label={t(`status.${r.verdict === "OK" ? "OK" : r.verdict}` as TKey)} /> Test #{r.index + 1} {r.hidden && <span className="muted">🔒</span>}</summary>
            {!r.hidden && (
              <div className="mt-2 grid gap-2 font-mono text-xs sm:grid-cols-3">
                <div><div className="mb-1 font-sans font-semibold muted">{t("practice.input")}</div><pre className="rounded bg-navy-50 p-2 dark:bg-navy-950">{r.input || "∅"}</pre></div>
                <div><div className="mb-1 font-sans font-semibold muted">{t("practice.expected")}</div><pre className="rounded bg-navy-50 p-2 dark:bg-navy-950">{r.expected}</pre></div>
                <div><div className="mb-1 font-sans font-semibold muted">{t("practice.got")}</div><pre className="rounded bg-navy-50 p-2 dark:bg-navy-950">{r.stdout}</pre></div>
              </div>
            )}
            {r.stderr && <pre className="mt-2 max-h-32 overflow-auto rounded bg-red-50 p-2 font-mono text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200">{r.stderr}</pre>}
          </details>
        ))}
      </div>
    </div>
  );
}

function RunOutput({ out }: { out: { compileError: string | null; stdout: string; stderr: string; exitCode: number | null; timedOut: boolean; durationMs: number } }) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      {out.compileError ? <pre className="max-h-60 overflow-auto rounded-xl bg-red-950 p-3 font-mono text-xs text-red-100">{t("practice.compileError")}:{"\n"}{out.compileError}</pre> : (
        <>
          <pre className="max-h-72 min-h-16 overflow-auto rounded-xl bg-navy-950 p-3 font-mono text-xs text-emerald-200">{out.stdout || "∅"}</pre>
          {out.stderr && <pre className="max-h-40 overflow-auto rounded-xl bg-red-950/80 p-3 font-mono text-xs text-red-100">{out.stderr}</pre>}
          <div className="text-xs muted">exit {out.exitCode ?? "-"} · {out.durationMs} ms {out.timedOut && `· ${t("status.TIME_LIMIT")}`}</div>
        </>
      )}
    </div>
  );
}

export function PracticeTask() {
  const { id } = useParams();
  const { t, pick } = useI18n();
  const { data: task, error, loading, reload } = useAsync(() => api.get<Task>(`/practice/assignments/${id}`), [id]);
  const [code, setCode] = useState("");
  const [stdin, setStdin] = useState("");
  const [tab, setTab] = useState<"output" | "result" | "history">("result");
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [runOut, setRunOut] = useState<Parameters<typeof RunOutput>[0]["out"] | null>(null);
  const [sub, setSub] = useState<Submission | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const loaded = useRef(false);

  useEffect(() => { if (task) { setCode(task.code); setStdin(task.testCases[0]?.input ?? ""); loaded.current = true; } }, [task]);
  useEffect(() => {
    if (!task || !loaded.current || code === task.code) return;
    setSaveState("saving");
    const h = setTimeout(() => api.put(`/practice/assignments/${task.id}/draft`, { code }).then(() => setSaveState("saved")).catch(() => setSaveState("idle")), 1200);
    return () => clearTimeout(h);
  }, [code, task]);

  if (loading) return <PageLoader />;
  if (error instanceof ApiError && error.status === 402) return <Container><LockedCard /></Container>;
  if (!task) return <Container><ErrorBox error={error} /></Container>;
  const runnable = task.language !== "html";
  const run = async () => {
    setBusy("run"); setErr(null); setTab("output");
    try { setRunOut(await api.post("/practice/run", { language: task.language, code, stdin })); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const submit = async () => {
    setBusy("submit"); setErr(null); setTab("result");
    try { setSub(await api.post<Submission>(`/practice/assignments/${task.id}/submit`, { code })); reload(); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6">
      <Link to={`/courses/${task.course.slug}`} className="text-sm muted hover:text-gold-600">← {pick(task.course, "title")}</Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="space-y-4">
          <div className="card p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge bg-navy-50 font-mono dark:bg-navy-800">{task.language}</span>
              <span className="badge bg-navy-50 dark:bg-navy-800">{task.points} pts</span>
              {task.isFinalProject && <span className="badge bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("course.finalProject")}</span>}
            </div>
            <h1 className="mt-3 text-2xl font-bold">{pick(task, "title")}</h1>
            <div className="mt-3"><Markdown text={pick(task, "description")} /></div>
          </div>
          {runnable && task.testCases.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 font-bold">{t("practice.tests")} <span className="text-sm font-normal muted">(+{task.hiddenTestCount} {t("practice.hidden")})</span></h2>
              <div className="space-y-2">
                {task.testCases.map((tc, i) => (
                  <div key={i} className="grid grid-cols-2 gap-2 font-mono text-xs">
                    <pre className="rounded-lg bg-navy-50 p-2 dark:bg-navy-950"><span className="font-sans text-[10px] font-bold uppercase muted">in</span>{"\n"}{tc.input}</pre>
                    <pre className="rounded-lg bg-navy-50 p-2 dark:bg-navy-950"><span className="font-sans text-[10px] font-bold uppercase muted">out</span>{"\n"}{tc.expected}</pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between text-xs muted"><span className="font-mono">main.{({ cpp: "cpp", csharp: "cs", javascript: "js", typescript: "ts", html: "html", css: "css" } as const)[task.language]}</span><span>{saveState === "saving" ? t("practice.saving") : saveState === "saved" ? `✓ ${t("common.saved")}` : ""}</span></div>
          <CodeEditor value={code} onChange={setCode} language={task.language} height="440px" />
          {runnable && (
            <div><label className="label">{t("practice.stdin")}</label><textarea className="input h-20 font-mono text-xs" value={stdin} onChange={(e) => setStdin(e.target.value)} /></div>
          )}
          <div className="flex flex-wrap gap-2">
            {runnable && <button className="btn-outline" onClick={run} disabled={!!busy}>{busy === "run" ? <Spinner /> : "▶"} {t("practice.run")}</button>}
            <button className="btn-gold" onClick={submit} disabled={!!busy}>{busy === "submit" ? <Spinner /> : "✓"} {t("practice.submit")}</button>
            <Link to={`/assistant?action=review&language=${task.language}&code=${encodeURIComponent(code.slice(0, 6000))}`} className="btn-ghost">🤖 {t("ai.review")}</Link>
          </div>
          <ErrorBox error={err} />
          <div className="card p-4">
            <div className="mb-3 flex gap-1 border-b border-navy-100 dark:border-navy-800">
              {([...(runnable ? ["output"] : []), "result", "history"] as const).map((k) => (
                <button key={k} onClick={() => setTab(k as typeof tab)} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === k ? "border-gold-500 text-navy-900 dark:text-white" : "border-transparent muted"}`}>
                  {k === "output" ? t("practice.output") : k === "result" ? t("practice.tests") : t("practice.history")}
                </button>
              ))}
            </div>
            {tab === "output" && (runOut ? <RunOutput out={runOut} /> : <p className="text-sm muted">▶ {t("practice.run")}</p>)}
            {tab === "result" && (sub ? <ResultPanel sub={sub} /> : <p className="text-sm muted">✓ {t("practice.submit")}</p>)}
            {tab === "history" && (
              <ul className="space-y-2 text-sm">
                {task.submissions.map((s) => <li key={s.id} className="flex items-center justify-between"><StatusBadge status={s.status} label={t(`status.${s.status}` as TKey)} /><span>{s.passedTests}/{s.totalTests}</span><span className="text-xs muted">{fmtDateTime(s.createdAt)}</span></li>)}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

const SAMPLES: Record<string, string> = {
  cpp: "#include <iostream>\nusing namespace std;\n\nint main() {\n    string name;\n    getline(cin, name);\n    cout << \"Salom, \" << name << \"!\" << endl;\n}\n",
  csharp: "using System;\n\nclass Program {\n    static void Main() {\n        var name = Console.ReadLine();\n        Console.WriteLine($\"Salom, {name}!\");\n    }\n}\n",
  javascript: "const input = require('fs').readFileSync(0, 'utf8').trim();\nconsole.log(`Salom, ${input}!`);\n",
  typescript: "import { readFileSync } from 'node:fs';\nconst name: string = readFileSync(0, 'utf8').trim();\nconsole.log(`Salom, ${name}!`);\n",
};

export function Playground() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [lang, setLang] = useState<"cpp" | "csharp" | "javascript" | "typescript">((params.get("lang") as "cpp") || "cpp");
  const [code, setCode] = useState(params.get("code") || SAMPLES[lang]);
  const [stdin, setStdin] = useState("Programming Academy");
  const [out, setOut] = useState<Parameters<typeof RunOutput>[0]["out"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const run = async () => {
    setBusy(true); setErr(null);
    try { setOut(await api.post("/practice/run", { language: lang, code, stdin })); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container>
      <PageHeader eyebrow="PA Practice Engine" title={t("practice.playgroundTitle")} actions={
        <select className="input w-auto" value={lang} onChange={(e) => { const l = e.target.value as typeof lang; setLang(l); setCode(SAMPLES[l]); }} aria-label={t("practice.language")}>
          <option value="cpp">C++ 17</option><option value="csharp">C# (Mono)</option><option value="javascript">JavaScript (Node 22)</option><option value="typescript">TypeScript</option>
        </select>} />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <CodeEditor value={code} onChange={setCode} language={lang} height="480px" />
        <div className="space-y-3">
          <div><label className="label">{t("practice.stdin")}</label><textarea className="input h-28 font-mono text-xs" value={stdin} onChange={(e) => setStdin(e.target.value)} /></div>
          <button className="btn-gold w-full" onClick={run} disabled={busy}>{busy ? <Spinner /> : "▶"} {t("practice.run")}</button>
          <ErrorBox error={err} />
          <div className="card p-4"><div className="label">{t("practice.output")}</div>{out ? <RunOutput out={out} /> : <p className="text-sm muted">—</p>}</div>
        </div>
      </div>
    </Container>
  );
}
