import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api, download } from "../lib/api";
import { useAsync, fmtDate, fmtDateTime } from "../lib/hooks";
import { useAuth } from "../lib/auth";
import type { Plan, Profile } from "../lib/types";
import { Container } from "../components/Layout";
import { copyText } from "../lib/browser";
import { LogoMark } from "../components/Logo";
import { Empty, ErrorBox, Notice, PageHeader, PageLoader, PlanBadge, Progress, Spinner, Stat, StatusBadge, useToast } from "../components/ui";

interface Dash {
  profile: Profile; plan: Plan;
  enrollments: { courseId: string; progressPct: number; completedAt: string | null; course: { slug: string; titleRu: string; titleTg: string; track: string; accentColor: string } }[];
  stats: { weekLessons: number; weekMinutes: number; solvedTasks: number; achievements: number; certificates: number; unread: number };
  goals: { weeklyLessons: number; weeklyDone: number; dailyMinutes: number };
  recent: { completedAt: string; lesson: { id: string; titleRu: string; titleTg: string; course: { slug: string; titleRu: string; titleTg: string } } }[];
  activity: Record<string, number>;
}

export function Dashboard() {
  const { t, pick, locale } = useI18n();
  const { data: d, error, loading } = useAsync(() => api.get<Dash>("/me/dashboard"));
  if (loading) return <PageLoader />;
  if (!d) return <Container><ErrorBox error={error} /></Container>;
  const days = Array.from({ length: 28 }, (_, i) => { const dt = new Date(Date.now() - (27 - i) * 86_400_000); return dt.toISOString().slice(0, 10); });
  const next = d.enrollments.find((e) => !e.completedAt);
  return (
    <Container>
      <div className="relative mb-8 overflow-hidden rounded-3xl bg-navy-900 p-7 text-white sm:p-10 animate-fade-up">
        <div className="pointer-events-none absolute -right-10 -top-10 opacity-10"><LogoMark size={260} /></div>
        <div className="relative">
          <div className="text-sm text-gold-300">{t("dash.welcome")},</div>
          <h1 className="mt-1 font-serif text-3xl font-bold sm:text-4xl">{d.profile.firstName} {d.profile.lastName}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><PlanBadge plan={d.plan.key} /><span>🔥 {d.profile.streakCount} · {t("dash.streak")}</span></div>
          {next && <Link to={`/courses/${next.course.slug}`} className="btn-gold mt-6">{t("dash.continue")}: {pick(next.course, "title")} →</Link>}
          {!next && <Link to="/courses" className="btn-gold mt-6">{t("home.explore")} →</Link>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("dash.streak")} value={d.profile.streakCount} icon="🔥" />
        <Stat label={t("dash.weekLessons")} value={d.stats.weekLessons} icon="📚" />
        <Stat label={t("dash.solved")} value={d.stats.solvedTasks} icon="✅" />
        <Stat label={t("dash.certs")} value={d.stats.certificates} icon="🎓" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-xl font-bold">{t("dash.myCourses")}</h2>
          {!d.enrollments.length ? <Empty>{t("dash.noCourses")} <Link to="/courses" className="font-semibold text-gold-600">{t("home.explore")}</Link></Empty> : (
            <div className="grid gap-3 sm:grid-cols-2">
              {d.enrollments.map((e) => (
                <Link key={e.courseId} to={`/courses/${e.course.slug}`} className="card card-hover p-5">
                  <div className="mb-2 h-1 w-10 rounded-full" style={{ background: e.course.accentColor }} />
                  <div className="font-semibold">{pick(e.course, "title")}</div>
                  <Progress value={e.progressPct} className="mt-3" />
                  <div className="mt-1 flex justify-between text-xs"><span className="muted">{e.completedAt ? `✓ ${t("course.completed")}` : t("course.progress")}</span><span className="font-semibold text-gold-600">{e.progressPct}%</span></div>
                </Link>
              ))}
            </div>
          )}
          <h2 className="mb-3 mt-8 text-xl font-bold">{t("dash.recent")}</h2>
          {!d.recent.length ? <Empty /> : (
            <ul className="card divide-y divide-navy-100 dark:divide-navy-800">
              {d.recent.map((r) => <li key={r.lesson.id}><Link to={`/lessons/${r.lesson.id}`} className="flex justify-between p-4 text-sm hover:bg-navy-50/50 dark:hover:bg-navy-800/40"><span>✓ {pick(r.lesson, "title")} <span className="muted">· {pick(r.lesson.course, "title")}</span></span><span className="text-xs muted">{fmtDate(r.completedAt, locale)}</span></Link></li>)}
            </ul>
          )}
        </section>
        <aside className="space-y-6">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">{t("dash.goals")}</h3><Link to="/profile" className="text-xs text-gold-600">{t("common.edit")}</Link></div>
            <div className="text-sm">{t("dash.weeklyGoal")}: <b>{d.goals.weeklyDone}/{d.goals.weeklyLessons}</b></div>
            <Progress value={(d.goals.weeklyDone / d.goals.weeklyLessons) * 100} className="mt-2" />
            <div className="mt-4 text-sm">{t("dash.dailyGoal")}: <b>{d.goals.dailyMinutes} {t("common.minutes")}</b> <span className="muted">· {d.stats.weekMinutes} {t("common.minutes")} / 7d</span></div>
          </div>
          <div className="card p-5">
            <h3 className="mb-3 font-bold">{t("dash.activity")}</h3>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((day) => { const n = d.activity[day] ?? 0; return <div key={day} title={`${day}: ${n}`} className={`aspect-square rounded ${n === 0 ? "bg-navy-50 dark:bg-navy-800" : n < 3 ? "bg-gold-300" : n < 6 ? "bg-gold-500" : "bg-gold-600"}`} />; })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Link to="/achievements" className="card card-hover p-4 text-center">🏅<div className="mt-1 font-semibold">{d.stats.achievements}</div><div className="text-xs muted">{t("nav.achievements")}</div></Link>
            <Link to="/notifications" className="card card-hover p-4 text-center">🔔<div className="mt-1 font-semibold">{d.stats.unread}</div><div className="text-xs muted">{t("nav.notifications")}</div></Link>
          </div>
        </aside>
      </div>
    </Container>
  );
}

export function ProfilePage() {
  const { t, setLocale, locale } = useI18n();
  const { refresh, me } = useAuth();
  const prof = useAsync(() => api.get<{ phone: string; email: string | null; referralCode: string; profile: Profile }>("/me/profile"));
  const refs = useAsync(() => api.get<{ code: string; referrals: { name: string; joinedAt: string; rewardGranted: boolean }[] }>("/me/referrals"));
  const analytics = useAsync(() => (me?.plan.advancedAnalytics ? api.get<{ submissionsByStatus: { status: string; _count: number }[]; acceptedByLanguage: { language: string; _count: number }[]; avgTestScore: number; testsTaken: number }>("/me/analytics") : Promise.resolve(null)), [me?.plan.key]);
  const [f, setF] = useState<Partial<Profile> | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", password: "" });
  const [pwErr, setPwErr] = useState<unknown>(null);
  const { toast, toastNode } = useToast();
  if (prof.loading || !prof.data) return <PageLoader />;
  const changePassword = async (e: FormEvent) => {
    e.preventDefault(); setPwErr(null);
    try { await api.post("/auth/password/change", pw); setPw({ currentPassword: "", password: "" }); toast(t("profile.passwordChanged")); } catch (x) { setPwErr(x); }
  };
  const v = { ...prof.data.profile, ...f };
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await api.put("/me/profile", { firstName: v.firstName, lastName: v.lastName, bio: v.bio ?? "", city: v.city ?? "", country: v.country ?? "", portfolioPublic: v.portfolioPublic, dailyGoalMinutes: Number(v.dailyGoalMinutes), weeklyGoalLessons: Number(v.weeklyGoalLessons) }); await refresh(); toast(t("common.saved")); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const inviteUrl = `${location.origin}/register?ref=${prof.data.referralCode}`;
  const portfolioUrl = `${location.origin}/u/${v.portfolioSlug}`;
  return (
    <Container className="max-w-5xl">
      {toastNode}
      <PageHeader title={t("profile.title")} subtitle={[prof.data.phone, prof.data.email].filter(Boolean).join(" · ")} />
      <div className="grid gap-6 md:grid-cols-[1fr_340px]">
        <form onSubmit={save} className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">{t("auth.firstName")}</label><input className="input" value={v.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} required /></div>
            <div><label className="label">{t("auth.lastName")}</label><input className="input" value={v.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} required /></div>
            <div><label className="label">{t("profile.city")}</label><input className="input" value={v.city ?? ""} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
            <div><label className="label">{t("profile.country")}</label><input className="input" value={v.country ?? ""} onChange={(e) => setF({ ...f, country: e.target.value })} /></div>
          </div>
          <div><label className="label">{t("profile.bio")}</label><textarea className="input h-24" value={v.bio ?? ""} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={500} /></div>
          <div className="border-t border-navy-100 pt-4 dark:border-navy-800"><h3 className="mb-3 font-bold">{t("profile.goals")}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">{t("profile.dailyMinutes")}</label><input className="input" type="number" min={5} max={600} value={v.dailyGoalMinutes} onChange={(e) => setF({ ...f, dailyGoalMinutes: Number(e.target.value) })} /></div>
              <div><label className="label">{t("profile.weeklyLessons")}</label><input className="input" type="number" min={1} max={100} value={v.weeklyGoalLessons} onChange={(e) => setF({ ...f, weeklyGoalLessons: Number(e.target.value) })} /></div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-4 dark:border-navy-800">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.portfolioPublic} onChange={(e) => setF({ ...f, portfolioPublic: e.target.checked })} /> {t("profile.public")}</label>
            <div className="flex items-center gap-2 text-sm"><span className="muted">{t("profile.language")}:</span>
              <select className="input w-auto py-1.5" value={locale} onChange={async (e) => { const l = e.target.value as "ru" | "tg"; setLocale(l); await api.put("/me/profile", { locale: l }); }}><option value="ru">Русский</option><option value="tg">Тоҷикӣ</option></select></div>
          </div>
          <ErrorBox error={err} />
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : t("common.save")}</button>
        </form>
        <aside className="space-y-6">
          <form onSubmit={changePassword} className="card space-y-3 p-5">
            <h3 className="font-bold">🔑 {t("profile.changePassword")}</h3>
            <div><label className="label" htmlFor="cur-pw">{t("profile.currentPassword")}</label><input id="cur-pw" className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
            <div><label className="label" htmlFor="new-pw">{t("auth.newPassword")}</label><input id="new-pw" className="input" type="password" autoComplete="new-password" minLength={8} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} required /><p className="mt-1 text-xs muted">{t("auth.passwordHint")}</p></div>
            <ErrorBox error={pwErr} />
            <button className="btn-primary w-full">{t("profile.changePassword")}</button>
          </form>
          <div className="card p-5">
            <h3 className="font-bold">{t("profile.portfolioLink")}</h3>
            <a href={portfolioUrl} className="mt-2 block break-all text-sm text-gold-600 underline">{portfolioUrl}</a>
          </div>
          <div className="card p-5">
            <h3 className="font-bold">🤝 {t("profile.referral")}</h3>
            <p className="mt-2 text-sm muted">{t("profile.referralText")}</p>
            <div className="mt-3 rounded-xl border-2 border-dashed border-gold-500 p-3 text-center font-mono text-xl font-bold tracking-widest">{prof.data.referralCode}</div>
            <button className="btn-outline mt-3 w-full text-xs" onClick={async () => { if (await copyText(inviteUrl)) toast(t("common.copied")); }}>{t("common.copy")}</button>
            {!!refs.data?.referrals.length && <div className="mt-4"><div className="label">{t("profile.invited")}</div><ul className="space-y-1 text-sm">{refs.data.referrals.map((r, i) => <li key={i} className="flex justify-between"><span>{r.name}</span><span>{r.rewardGranted ? "🎁" : "…"}</span></li>)}</ul></div>}
          </div>
          {analytics.data && (
            <div className="card p-5 text-sm">
              <h3 className="mb-3 font-bold">📈 {t("profile.analytics")}</h3>
              <div>Avg test score: <b>{analytics.data.avgTestScore}%</b> ({analytics.data.testsTaken})</div>
              <ul className="mt-2 space-y-1">{analytics.data.submissionsByStatus.map((s) => <li key={s.status} className="flex justify-between"><span>{t(`status.${s.status}` as TKey)}</span><b>{s._count}</b></li>)}</ul>
              <ul className="mt-2 space-y-1 border-t border-navy-100 pt-2 dark:border-navy-800">{analytics.data.acceptedByLanguage.map((s) => <li key={s.language} className="flex justify-between font-mono"><span>{s.language}</span><b>{s._count}</b></li>)}</ul>
            </div>
          )}
        </aside>
      </div>
    </Container>
  );
}

interface Cert { id: string; number: string; kind: string; titleRu: string; titleTg: string; issuedAt: string; placeRank: number | null; verifyUrl: string; revokedAt: string | null }
interface Elig { course: { id: string; slug: string; titleRu: string; titleTg: string }; lessonsTotal: number; lessonsDone: number; finalTestsTotal: number; finalTestsPassed: number; finalProjectsTotal: number; finalProjectsAccepted: number; progressPct: number; complete: boolean }

export function Certificates() {
  const { t, pick, locale } = useI18n();
  const { me } = useAuth();
  const certs = useAsync(() => api.get<Cert[]>("/certificates"));
  const elig = useAsync(() => api.get<Elig[]>("/certificates/eligibility"));
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (certs.loading) return <PageLoader />;
  const have = new Set(certs.data?.map((c) => c.titleRu));
  const issue = async (courseId: string) => {
    setBusy(courseId); setErr(null);
    try { await api.post(`/certificates/course/${courseId}`); certs.reload(); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  return (
    <Container>
      <PageHeader eyebrow="PA" title={t("cert.title")} />
      <ErrorBox error={err} />
      {!certs.data?.length ? <Empty /> : (
        <div className="grid gap-5 md:grid-cols-2">
          {certs.data.map((c) => (
            <div key={c.id} className="relative overflow-hidden rounded-2xl border-2 border-gold-500/60 bg-gradient-to-br from-white to-gold-100/40 p-6 dark:from-navy-900 dark:to-navy-800">
              <div className="absolute right-4 top-4 opacity-20"><LogoMark size={70} /></div>
              <div className="eyebrow">{c.kind === "COURSE" ? t("cert.course") : `${t("cert.diploma")}${c.placeRank ? ` · ${c.placeRank} ${t("cert.place")}` : ""}`}</div>
              <h3 className="mt-2 text-xl font-bold">{pick(c, "title")}</h3>
              <div className="mt-3 text-sm muted">{t("cert.number")}: <span className="font-mono">{c.number}</span> · {t("cert.issued")}: {fmtDate(c.issuedAt, locale)}</div>
              {c.revokedAt && <div className="mt-2 text-sm font-semibold text-red-600">{t("cert.invalid")}</div>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-primary" disabled={!!c.revokedAt} onClick={() => download(`/certificates/${c.id}/pdf`, `${c.number}.pdf`).catch(setErr)}>⬇ PDF</button>
                <a className="btn-outline" href={c.verifyUrl} target="_blank" rel="noreferrer">QR ✓ {t("cert.verify")}</a>
              </div>
            </div>
          ))}
        </div>
      )}
      <h2 className="mb-3 mt-10 text-xl font-bold">{t("cert.eligibility")}</h2>
      {!me?.plan.certificates && <div className="mb-4"><Notice tone="warn">{t("err.PLAN_UPGRADE_REQUIRED")} — <Link to="/pricing" className="font-semibold underline">PRO</Link></Notice></div>}
      <div className="grid gap-3 md:grid-cols-2">
        {elig.data?.map((e) => (
          <div key={e.course.id} className="card p-5">
            <div className="flex items-center justify-between"><Link to={`/courses/${e.course.slug}`} className="font-semibold hover:text-gold-600">{pick(e.course, "title")}</Link><span className="font-bold text-gold-600">{e.progressPct}%</span></div>
            <Progress value={e.progressPct} className="mt-2" />
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div>{t("cert.lessons")}<div className="font-bold">{e.lessonsDone}/{e.lessonsTotal}</div></div>
              <div>{t("cert.finalTests")}<div className="font-bold">{e.finalTestsPassed}/{e.finalTestsTotal}</div></div>
              <div>{t("cert.finalProjects")}<div className="font-bold">{e.finalProjectsAccepted}/{e.finalProjectsTotal}</div></div>
            </div>
            {e.complete && !have.has(e.course.titleRu) && <button className="btn-gold mt-4 w-full" disabled={busy === e.course.id || !me?.plan.certificates} onClick={() => issue(e.course.id)}>{busy === e.course.id ? <Spinner /> : `🎓 ${t("cert.get")}`}</button>}
          </div>
        ))}
      </div>
    </Container>
  );
}

export function Achievements() {
  const { t, pick, locale } = useI18n();
  const { data, loading } = useAsync(() => api.get<{ id: string; icon: string; titleRu: string; titleTg: string; descRu: string; descTg: string; earnedAt: string | null }[]>("/me/achievements"));
  if (loading) return <PageLoader />;
  return (
    <Container>
      <PageHeader title={t("nav.achievements")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data?.map((a) => (
          <div key={a.id} className={`card p-6 text-center ${a.earnedAt ? "ring-2 ring-gold-500/50" : "opacity-50 grayscale"}`}>
            <div className="text-5xl">{a.icon}</div>
            <div className="mt-3 font-bold">{pick(a, "title")}</div>
            <div className="mt-1 text-xs muted">{pick(a, "desc")}</div>
            <div className="mt-3 text-xs font-semibold text-gold-600">{a.earnedAt ? `${t("ach.earned")} ${fmtDate(a.earnedAt, locale)}` : t("ach.locked")}</div>
          </div>
        ))}
      </div>
    </Container>
  );
}

export function Notifications() {
  const { t, pick } = useI18n();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const { data, loading, reload } = useAsync(() => api.get<{ id: string; titleRu: string; titleTg: string; bodyRu: string; bodyTg: string; link: string | null; readAt: string | null; createdAt: string }[]>("/me/notifications"));
  if (loading) return <PageLoader />;
  return (
    <Container className="max-w-3xl">
      <PageHeader title={t("nav.notifications")} actions={<button className="btn-outline" onClick={async () => { await api.post("/me/notifications/read-all"); reload(); refresh(); }}>{t("notif.markAll")}</button>} />
      {!data?.length ? <Empty /> : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li key={n.id}>
              <button className={`card w-full p-4 text-left transition hover:border-gold-300 ${n.readAt ? "" : "border-l-4 border-l-gold-500"}`} onClick={async () => { await api.post(`/me/notifications/${n.id}/read`); refresh(); if (n.link) nav(n.link); else reload(); }}>
                <div className="flex justify-between gap-3"><span className="font-semibold">{pick(n, "title")}</span><span className="shrink-0 text-xs muted">{fmtDateTime(n.createdAt)}</span></div>
                <div className="mt-1 text-sm muted">{pick(n, "body")}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

export function History() {
  const { t, pick } = useI18n();
  const [tab, setTab] = useState<"lessons" | "tests" | "subs">("lessons");
  const lessons = useAsync(() => api.get<{ id: string; completedAt: string; timeSpentSec: number; lesson: { id: string; titleRu: string; titleTg: string; course: { titleRu: string; titleTg: string } } }[]>("/me/history"));
  const tests = useAsync(() => api.get<{ id: string; score: number; passed: boolean; createdAt: string; test: { id: string; titleRu: string; titleTg: string; isFinal: boolean } }[]>("/me/test-results"));
  const subs = useAsync(() => api.get<{ id: string; status: string; passedTests: number; totalTests: number; language: string; createdAt: string; assignment: { id: string; titleRu: string; titleTg: string } | null; olympiadProblem: { titleRu: string; titleTg: string } | null }[]>("/practice/submissions"));
  return (
    <Container className="max-w-4xl">
      <PageHeader title={t("nav.history")} />
      <div className="mb-4 flex gap-1 border-b border-navy-100 dark:border-navy-800">
        {([["lessons", "hist.lessons"], ["tests", "hist.tests"], ["subs", "hist.submissions"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? "border-gold-500" : "border-transparent muted"}`}>{t(l)}</button>)}
      </div>
      <div className="card divide-y divide-navy-100 dark:divide-navy-800">
        {tab === "lessons" && (lessons.data?.length ? lessons.data.map((h) => <Link key={h.id} to={`/lessons/${h.lesson.id}`} className="flex justify-between gap-3 p-4 text-sm hover:bg-navy-50/50 dark:hover:bg-navy-800/40"><span>{pick(h.lesson, "title")} <span className="muted">· {pick(h.lesson.course, "title")}</span></span><span className="shrink-0 text-xs muted">{fmtDateTime(h.completedAt)} · {Math.round(h.timeSpentSec / 60)} {t("common.minutes")}</span></Link>) : <div className="p-6"><Empty /></div>)}
        {tab === "tests" && (tests.data?.length ? tests.data.map((r) => <Link key={r.id} to={`/tests/${r.test.id}`} className="flex items-center justify-between gap-3 p-4 text-sm hover:bg-navy-50/50 dark:hover:bg-navy-800/40"><span>{pick(r.test, "title")}</span><span className="flex items-center gap-3"><b>{r.score}%</b><StatusBadge status={r.passed ? "OK" : "FAILED"} label={r.passed ? "✓" : "✗"} /><span className="text-xs muted">{fmtDateTime(r.createdAt)}</span></span></Link>) : <div className="p-6"><Empty /></div>)}
        {tab === "subs" && (subs.data?.length ? subs.data.map((s) => <div key={s.id} className="flex items-center justify-between gap-3 p-4 text-sm"><span>{s.assignment ? <Link to={`/practice/${s.assignment.id}`} className="hover:text-gold-600">{pick(s.assignment, "title")}</Link> : pick(s.olympiadProblem, "title")} <span className="font-mono text-xs muted">{s.language}</span></span><span className="flex items-center gap-3"><StatusBadge status={s.status} label={t(`status.${s.status}` as TKey)} />{s.passedTests}/{s.totalTests}<span className="text-xs muted">{fmtDateTime(s.createdAt)}</span></span></div>) : <div className="p-6"><Empty /></div>)}
      </div>
    </Container>
  );
}

export function Projects() {
  const { t, locale } = useI18n();
  const { data, loading } = useAsync(() => api.get<{ id: string; title: string; kind: string; isPublished: boolean; publishSlug: string | null; showInPortfolio: boolean; updatedAt: string }[]>("/me/projects"));
  if (loading) return <PageLoader />;
  return (
    <Container>
      <PageHeader title={t("nav.projects")} actions={<Link to="/studio" className="btn-gold">+ {t("studio.newProject")}</Link>} />
      {!data?.length ? <Empty /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => (
            <div key={p.id} className="card p-5">
              <div className="flex items-start justify-between"><div className="font-semibold">{p.title}</div><span className="badge bg-navy-50 text-[10px] dark:bg-navy-800">{p.kind}</span></div>
              <div className="mt-1 text-xs muted">{fmtDate(p.updatedAt, locale)} {p.showInPortfolio && "· ⭐ portfolio"}</div>
              <div className="mt-4 flex gap-2"><Link to={`/studio/${p.id}`} className="btn-outline text-xs">{t("common.edit")}</Link>{p.isPublished && p.publishSlug && <a href={`/sites/${p.publishSlug}`} target="_blank" rel="noreferrer" className="btn-ghost text-xs">🌐 {t("common.open")}</a>}</div>
            </div>
          ))}
        </div>
      )}
    </Container>
  );
}

export function Feedback() {
  const { t, pick } = useI18n();
  const { data, loading } = useAsync(() => api.get<{ id: string; message: string; rating: number | null; createdAt: string; teacher: { profile: { firstName: string; lastName: string } | null }; submission: { assignment: { titleRu: string; titleTg: string } | null } | null; project: { title: string } | null }[]>("/me/feedback"));
  if (loading) return <PageLoader />;
  return (
    <Container className="max-w-3xl">
      <PageHeader title={t("nav.feedback")} />
      {!data?.length ? <Empty /> : (
        <ul className="space-y-3">
          {data.map((f) => (
            <li key={f.id} className="card p-5">
              <div className="flex justify-between text-sm"><span className="font-semibold">👩‍🏫 {f.teacher.profile?.firstName} {f.teacher.profile?.lastName}</span><span className="text-xs muted">{fmtDateTime(f.createdAt)}</span></div>
              {(f.submission?.assignment || f.project) && <div className="mt-1 text-xs muted">{f.submission?.assignment ? pick(f.submission.assignment, "title") : f.project?.title}</div>}
              {f.rating && <div className="mt-1 text-gold-500">{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</div>}
              <p className="mt-2 whitespace-pre-wrap text-sm">{f.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

export function Verify() {
  const { code } = useParams();
  const { t, pick, locale } = useI18n();
  const nav = useNavigate();
  const [input, setInput] = useState("");
  const { data, error, loading } = useAsync(() => (code ? api.get<{ valid: boolean; number: string; kind: string; studentName: string; titleRu: string; titleTg: string; placeRank: number | null; issuedAt: string }>(`/certificates/verify/${code}`) : Promise.resolve(null)), [code]);
  return (
    <Container className="max-w-xl">
      <div className="mb-6 text-center"><LogoMark size={64} /><h1 className="mt-3 text-3xl font-bold">{t("cert.verify")}</h1></div>
      {!code && <form className="card flex gap-2 p-5" onSubmit={(e) => { e.preventDefault(); const c = input.trim().split("/").pop(); if (c) nav(`/verify/${c}`); }}><input className="input font-mono" placeholder="https://…/verify/XXXX" value={input} onChange={(e) => setInput(e.target.value)} /><button className="btn-primary">{t("auth.verify")}</button></form>}
      {code && loading && <PageLoader />}
      {code && error ? <Notice tone="warn">✗ {t("cert.notFound")}</Notice> : null}
      {data && (
        <div className={`card border-2 p-8 text-center ${data.valid ? "border-emerald-500" : "border-red-500"}`}>
          <div className="text-5xl">{data.valid ? "✅" : "⛔"}</div>
          <div className={`mt-3 text-lg font-bold ${data.valid ? "text-emerald-600" : "text-red-600"}`}>{data.valid ? t("cert.valid") : t("cert.invalid")}</div>
          <div className="mt-6 font-serif text-3xl font-bold">{data.studentName}</div>
          <div className="mt-2">{pick(data, "title")}{data.placeRank ? ` · ${data.placeRank} ${t("cert.place")}` : ""}</div>
          <div className="mt-4 text-sm muted">{t("cert.number")}: <span className="font-mono">{data.number}</span> · {fmtDate(data.issuedAt, locale)}</div>
        </div>
      )}
    </Container>
  );
}

export function Portfolio() {
  const { slug } = useParams();
  const { t, pick } = useI18n();
  const { data, error, loading } = useAsync(() => api.get<{ firstName: string; lastName: string; bio: string | null; city: string | null; streak: number; solvedTasks: number; projects: { title: string; description: string | null; publishSlug: string }[]; certificates: { number: string; titleRu: string; titleTg: string; verificationCode: string; placeRank: number | null }[]; achievements: { key: string; icon: string; titleRu: string; titleTg: string }[] }>(`/public/portfolio/${slug}`), [slug]);
  if (loading) return <PageLoader />;
  if (!data) return <Container><ErrorBox error={error} /></Container>;
  return (
    <Container className="max-w-4xl">
      <div className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-navy-900 via-navy-700 to-gold-600" />
        <div className="-mt-12 p-6">
          <div className="grid size-24 place-items-center rounded-full bg-navy-900 font-serif text-3xl font-bold text-gold-400 ring-4 ring-white dark:ring-navy-900">{data.firstName[0]}{data.lastName[0]}</div>
          <h1 className="mt-3 text-3xl font-bold">{data.firstName} {data.lastName}</h1>
          {data.city && <div className="muted">📍 {data.city}</div>}
          {data.bio && <p className="mt-3 max-w-2xl">{data.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">{data.achievements.map((a) => <span key={a.key} className="badge bg-gold-100 text-navy-900 dark:bg-gold-600/20 dark:text-gold-200">{a.icon} {pick(a, "title")}</span>)}</div>
          <div className="mt-4 flex gap-6 text-sm"><span><b>{data.solvedTasks}</b> {t("portfolio.solved")}</span><span>🔥 <b>{data.streak}</b></span></div>
        </div>
      </div>
      {!!data.certificates.length && <><h2 className="mb-3 mt-8 text-xl font-bold">{t("cert.title")}</h2><div className="grid gap-3 sm:grid-cols-2">{data.certificates.map((c) => <Link key={c.number} to={`/verify/${c.verificationCode}`} className="card card-hover p-4"><div className="font-semibold">🎓 {pick(c, "title")}</div><div className="font-mono text-xs muted">{c.number}</div></Link>)}</div></>}
      {!!data.projects.length && <><h2 className="mb-3 mt-8 text-xl font-bold">{t("portfolio.projects")}</h2><div className="grid gap-3 sm:grid-cols-2">{data.projects.map((p) => <a key={p.publishSlug} href={`/sites/${p.publishSlug}`} target="_blank" rel="noreferrer" className="card card-hover p-4"><div className="font-semibold">🌐 {p.title}</div>{p.description && <div className="text-sm muted">{p.description}</div>}</a>)}</div></>}
    </Container>
  );
}
