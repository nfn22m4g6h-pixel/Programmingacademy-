import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api } from "../lib/api";
import { useAsync, fmtDateTime } from "../lib/hooks";
import { useAuth } from "../lib/auth";
import { Container } from "../components/Layout";
import { Empty, ErrorBox, Markdown, PageHeader, PageLoader, Spinner } from "../components/ui";
import { CodeEditor } from "../components/CodeEditor";
import { ResultPanel } from "./Practice";

interface Oly { id: string; slug: string; titleRu: string; titleTg: string; descriptionRu: string; descriptionTg: string; language: "cpp" | "csharp"; startsAt: string; endsAt: string; durationMin: number; phase: "UPCOMING" | "LIVE" | "ENDED"; _count?: { participants: number; problems: number } }
const PHASE: Record<string, [TKey, string]> = { LIVE: ["oly.live", "bg-emerald-500 text-white"], UPCOMING: ["oly.upcoming", "bg-gold-500 text-navy-950"], ENDED: ["oly.ended", "bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-navy-100"] };

export function OlympiadList() {
  const { t, pick } = useI18n();
  const { data, error, loading } = useAsync(() => api.get<Oly[]>("/olympiads"));
  if (loading) return <PageLoader />;
  return (
    <Container>
      <PageHeader eyebrow="PA" title={t("oly.title")} subtitle={t("home.f5d")} />
      <ErrorBox error={error} />
      {!data?.length ? <Empty /> : (
        <div className="grid gap-5 md:grid-cols-2">
          {data.map((o) => (
            <Link key={o.id} to={`/olympiads/${o.slug}`} className="card card-hover relative overflow-hidden p-6">
              <div className="absolute -right-6 -top-6 text-8xl opacity-[0.06]">🏆</div>
              <div className="flex items-center gap-2"><span className={`badge ${PHASE[o.phase][1]}`}>{o.phase === "LIVE" && "● "}{t(PHASE[o.phase][0])}</span><span className="badge bg-navy-50 font-mono dark:bg-navy-800">{o.language === "cpp" ? "C++" : "C#"}</span></div>
              <h2 className="mt-3 text-2xl font-bold">{pick(o, "title")}</h2>
              <p className="mt-2 line-clamp-2 text-sm muted">{pick(o, "description")}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-xs muted"><span>📅 {fmtDateTime(o.startsAt)}</span><span>⏱ {o.durationMin} {t("common.minutes")}</span><span>👥 {o._count?.participants} {t("oly.participants")}</span></div>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}

interface Problem { id: string; order: number; titleRu: string; titleTg: string; statementRu: string; statementTg: string; points: number; starterCode: string; examples: { input: string; expected: string }[] }
interface OlyDetail extends Oly { problems: Problem[]; me: { totalScore: number; deadline: string; finishedAt: string | null; bestScores: Record<string, number> } | null; serverTime: string }

function Countdown({ to, offset }: { to: string; offset: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h); }, []);
  const left = Math.max(0, new Date(to).getTime() - (now + offset));
  const h = Math.floor(left / 3_600_000), m = Math.floor((left % 3_600_000) / 60_000), s = Math.floor((left % 60_000) / 1000);
  return <span className={`font-mono text-2xl font-bold tabular-nums ${left < 5 * 60_000 ? "text-red-500" : "text-gold-500"}`}>{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</span>;
}

function Leaderboard({ slug }: { slug: string }) {
  const { t } = useI18n();
  const { data } = useAsync(() => api.get<{ rank: number; name: string; city: string | null; totalScore: number; penaltySec: number; isMe: boolean }[]>(`/olympiads/${slug}/leaderboard`), [slug]);
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-navy-100 p-4 font-bold dark:border-navy-800">🏅 {t("oly.leaderboard")}</div>
      {!data?.length ? <div className="p-6 text-center text-sm muted">{t("common.empty")}</div> : (
        <table className="w-full text-sm">
          <thead className="bg-navy-50/60 text-left text-xs uppercase muted dark:bg-navy-800/40"><tr><th className="px-4 py-2">{t("oly.rank")}</th><th className="px-4 py-2">{t("oly.name")}</th><th className="px-4 py-2 text-right">{t("oly.score")}</th></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.rank} className={`border-t border-navy-100 dark:border-navy-800 ${r.isMe ? "bg-gold-100/50 dark:bg-gold-600/10" : ""}`}>
                <td className="px-4 py-2 font-bold">{r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</td>
                <td className="px-4 py-2">{r.name} {r.city && <span className="text-xs muted">· {r.city}</span>}</td>
                <td className="px-4 py-2 text-right font-mono font-semibold">{r.totalScore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function OlympiadDetail() {
  const { slug } = useParams();
  const { t, pick } = useI18n();
  const { me } = useAuth();
  const { data: o, error, loading, reload } = useAsync(() => (me ? api.get<OlyDetail>(`/olympiads/${slug}`) : Promise.resolve(null)), [slug, me?.id]);
  const [active, setActive] = useState(0);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [sub, setSub] = useState<Record<string, Parameters<typeof ResultPanel>[0]["sub"]>>({});
  if (!me) return <Container><PageHeader title={t("oly.title")} /><Link to={`/login?next=/olympiads/${slug}`} className="btn-gold">{t("nav.login")}</Link><div className="mt-8"><Leaderboard slug={slug!} /></div></Container>;
  if (loading) return <PageLoader />;
  if (!o) return <Container><ErrorBox error={error} /></Container>;
  const offset = new Date(o.serverTime).getTime() - Date.now();
  const timeUp = o.me && (o.me.finishedAt || new Date(o.me.deadline).getTime() < Date.now() + offset);
  const join = async () => { setErr(null); try { await api.post(`/olympiads/${o.slug}/join`); reload(); } catch (e) { setErr(e); } };
  const p = o.problems[active];
  const submit = async () => {
    if (!p) return;
    setBusy(true); setErr(null);
    try { const r = await api.post<Parameters<typeof ResultPanel>[0]["sub"]>(`/olympiads/${o.slug}/problems/${p.id}/submit`, { code: codes[p.id] ?? p.starterCode }); setSub({ ...sub, [p.id]: r }); reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container className="max-w-[1500px]">
      <Link to="/olympiads" className="text-sm muted hover:text-gold-600">← {t("nav.olympiads")}</Link>
      <div className="mt-3 mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className={`badge ${PHASE[o.phase][1]}`}>{t(PHASE[o.phase][0])}</span>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{pick(o, "title")}</h1>
          <p className="mt-2 max-w-2xl muted">{pick(o, "description")}</p>
        </div>
        {o.me && o.phase === "LIVE" && (
          <div className="card flex items-center gap-4 p-4">
            {timeUp ? <span className="font-bold text-red-500">{t("oly.timeUp")}</span> : <div><div className="text-xs uppercase muted">{t("oly.timeLeft")}</div><Countdown to={o.me.deadline} offset={offset} /></div>}
            <div className="border-l border-navy-100 pl-4 dark:border-navy-800"><div className="text-xs uppercase muted">{t("oly.score")}</div><div className="font-serif text-2xl font-bold">{o.me.totalScore}</div></div>
          </div>
        )}
      </div>
      <ErrorBox error={err} />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          {o.phase === "UPCOMING" && <div className="card p-8 text-center"><div className="text-4xl">⏳</div><p className="mt-2">{t("oly.starts")}: <b>{fmtDateTime(o.startsAt)}</b> · {t("oly.duration")}: {o.durationMin} {t("common.minutes")}</p></div>}
          {o.phase === "LIVE" && !o.me && <div className="card p-8 text-center"><p className="mb-4 muted">{t("oly.joinFirst")}</p><button className="btn-gold px-8 py-3" onClick={join}>🏁 {t("oly.join")}</button></div>}
          {o.problems.length > 0 && p && (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {o.problems.map((x, i) => (
                  <button key={x.id} onClick={() => setActive(i)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${active === i ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "bg-white ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-navy-700"}`}>
                    {pick(x, "title")} <span className="ml-1 font-mono text-xs opacity-70">{o.me?.bestScores?.[x.id] ?? 0}/{x.points}</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="card p-5">
                  <h2 className="text-xl font-bold">{pick(p, "title")}</h2>
                  <div className="text-xs muted">{p.points} {t("oly.points")}</div>
                  <div className="mt-3"><Markdown text={pick(p, "statement")} /></div>
                  <h3 className="mt-4 mb-2 font-semibold">{t("oly.examples")}</h3>
                  {p.examples.map((e, i) => <div key={i} className="mb-2 grid grid-cols-2 gap-2 font-mono text-xs"><pre className="rounded bg-navy-50 p-2 dark:bg-navy-950">{e.input}</pre><pre className="rounded bg-navy-50 p-2 dark:bg-navy-950">{e.expected}</pre></div>)}
                </div>
                <div className="space-y-3">
                  <CodeEditor key={p.id} value={codes[p.id] ?? p.starterCode} onChange={(v) => setCodes({ ...codes, [p.id]: v })} language={o.language} height="360px" readOnly={!!timeUp || o.phase !== "LIVE"} />
                  {o.phase === "LIVE" && o.me && !timeUp && (
                    <div className="flex gap-2">
                      <button className="btn-gold flex-1" onClick={submit} disabled={busy}>{busy ? <Spinner /> : "✓"} {t("practice.submit")}</button>
                      <button className="btn-outline" onClick={async () => { await api.post(`/olympiads/${o.slug}/finish`); reload(); }}>{t("oly.finish")}</button>
                    </div>
                  )}
                  {sub[p.id] && <div className="card p-4"><ResultPanel sub={sub[p.id]} /></div>}
                </div>
              </div>
            </>
          )}
        </div>
        <Leaderboard slug={o.slug} />
      </div>
    </Container>
  );
}
