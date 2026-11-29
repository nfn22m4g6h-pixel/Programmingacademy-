import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { useAuth } from "../lib/auth";
import type { Course } from "../lib/types";
import { Container } from "../components/Layout";
import { ErrorBox, LockedCard, PageHeader, PageLoader, Progress, Spinner, Notice } from "../components/ui";
import { ApiError } from "../lib/api";

const TRACK_ICON: Record<string, string> = { CPP: "⚙️", CSHARP: "♯", WEB: "🌐" };

export function CoursesList() {
  const { t, pick } = useI18n();
  const { data, error, loading, reload } = useAsync(() => api.get<Course[]>("/courses"));
  const [track, setTrack] = useState<string>("ALL");
  if (loading) return <PageLoader />;
  const list = (data ?? []).filter((c) => track === "ALL" || c.track === track);
  return (
    <Container>
      <PageHeader eyebrow={t("home.tracks")} title={t("nav.courses")} subtitle={t("home.f1d")} />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-6 flex flex-wrap gap-2">
        {["ALL", "CPP", "CSHARP", "WEB"].map((k) => (
          <button key={k} onClick={() => setTrack(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${track === k ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "bg-white ring-1 ring-navy-100 hover:ring-gold-500 dark:bg-navy-900 dark:ring-navy-700"}`}>
            {k === "ALL" ? t("common.all") : t(`track.${k}` as TKey)}
          </button>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c, i) => (
          <Link key={c.id} to={`/courses/${c.slug}`} className="card card-hover group flex flex-col overflow-hidden animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="relative h-28 p-5" style={{ background: `linear-gradient(135deg, ${c.accentColor}, #0B1F4B)` }}>
              <span className="absolute right-4 top-4 text-3xl opacity-80">{TRACK_ICON[c.track]}</span>
              <span className="badge bg-white/15 text-white backdrop-blur">{t(`level.${c.level}` as TKey)}</span>
              {c.locked ? <span className="badge absolute bottom-4 left-5 bg-gold-500 text-navy-950">🔒 {c.requiredPlan === "FREE" ? "" : "PRO"}</span> : c.requiredPlan === "FREE" && <span className="badge absolute bottom-4 left-5 bg-emerald-400 text-navy-950">{t("common.free")}</span>}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-xl font-bold group-hover:text-gold-600">{pick(c, "title")}</h3>
              <p className="mt-2 line-clamp-2 flex-1 text-sm muted">{pick(c, "description")}</p>
              <div className="mt-4 flex gap-4 text-xs muted">
                <span>📄 {c._count?.lessons} {t("course.lessons")}</span>
                <span>💻 {c._count?.assignments} {t("course.tasks")}</span>
                <span>✔ {c._count?.tests} {t("course.tests")}</span>
              </div>
              {c.enrolled && <div className="mt-4"><Progress value={c.progressPct ?? 0} /><div className="mt-1 text-right text-xs font-semibold text-gold-600">{c.progressPct}%</div></div>}
            </div>
          </Link>
        ))}
      </div>
    </Container>
  );
}

interface CourseDetailT extends Course {
  access: boolean;
  lessons: { id: string; order: number; titleRu: string; titleTg: string; isPreview: boolean; durationMin: number; videoUrl: string | null }[];
  assignments: { id: string; titleRu: string; titleTg: string; points: number; isFinalProject: boolean; isAdvanced: boolean }[];
  tests: { id: string; titleRu: string; titleTg: string; isFinal: boolean; isBasic: boolean; passingScore: number }[];
  completion: { lessonsTotal: number; lessonsDone: number; finalTestsTotal: number; finalTestsPassed: number; finalProjectsTotal: number; finalProjectsAccepted: number; progressPct: number; complete: boolean } | null;
  completedLessonIds: string[];
  teacher: { profile: { firstName: string; lastName: string } | null } | null;
}

export function CourseDetail() {
  const { slug } = useParams();
  const { t, pick } = useI18n();
  const { me } = useAuth();
  const nav = useNavigate();
  const { data: c, error, loading } = useAsync(() => api.get<CourseDetailT>(`/courses/${slug}`), [slug]);
  if (loading) return <PageLoader />;
  if (!c) return <Container><ErrorBox error={error} /></Container>;
  const done = new Set(c.completedLessonIds);
  const nextLesson = c.lessons.find((l) => !done.has(l.id)) ?? c.lessons[0];
  const start = async () => {
    if (!me) return nav(`/register`);
    await api.post(`/courses/${c.slug}/enroll`).catch(() => undefined);
    nav(`/lessons/${nextLesson.id}`);
  };
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 85% 20%, ${c.accentColor}, transparent 55%)` }} />
        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:py-16">
          <Link to="/courses" className="text-sm text-navy-100/70 hover:text-gold-300">← {t("nav.courses")}</Link>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="badge bg-white/10">{t(`track.${c.track}` as TKey)}</span>
            <span className="badge bg-white/10">{t(`level.${c.level}` as TKey)}</span>
            {c.requiredPlan === "FREE" ? <span className="badge bg-emerald-400 text-navy-950">{t("common.free")}</span> : <span className="badge bg-gold-500 text-navy-950">PRO</span>}
          </div>
          <h1 className="mt-4 text-4xl font-bold sm:text-5xl">{pick(c, "title")}</h1>
          <p className="mt-4 max-w-2xl text-lg text-navy-100/80">{pick(c, "description")}</p>
          {c.teacher?.profile && <p className="mt-3 text-sm text-navy-100/60">{t("course.teacher")}: {c.teacher.profile.firstName} {c.teacher.profile.lastName}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button onClick={start} className="btn-gold px-6 py-3">{c.completion?.lessonsDone ? t("course.continue") : t("course.enroll")} →</button>
            {!c.access && <Link to="/pricing" className="btn px-5 py-3 text-white ring-1 ring-white/20 hover:bg-white/10">{t("common.upgrade")}</Link>}
          </div>
        </div>
      </section>
      <Container className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <section>
            <h2 className="mb-4 text-2xl font-bold">{t("course.program")}</h2>
            <ol className="card divide-y divide-navy-100 dark:divide-navy-800">
              {c.lessons.map((l) => {
                const open = c.access || l.isPreview;
                return (
                  <li key={l.id}>
                    <Link to={open ? `/lessons/${l.id}` : "/pricing"} className="flex items-center gap-4 p-4 transition hover:bg-navy-50/60 dark:hover:bg-navy-800/40">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${done.has(l.id) ? "bg-emerald-500 text-white" : "bg-navy-50 text-navy-800 dark:bg-navy-800 dark:text-navy-100"}`}>{done.has(l.id) ? "✓" : l.order}</span>
                      <span className="flex-1">
                        <span className="font-semibold">{pick(l, "title")}</span>
                        <span className="mt-0.5 block text-xs muted">{l.durationMin} {t("common.minutes")}{l.videoUrl ? " · ▶ video" : ""}</span>
                      </span>
                      {l.isPreview && !c.access && <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{t("course.preview")}</span>}
                      {!open && <span>🔒</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
          <section className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 text-lg font-bold">{t("course.assignments")}</h3>
              <ul className="space-y-2">
                {c.assignments.map((a) => (
                  <li key={a.id}><Link to={`/practice/${a.id}`} className="card card-hover flex items-center justify-between p-3 text-sm">
                    <span>{a.isFinalProject ? "🎯 " : "💻 "}{pick(a, "title")}</span>
                    <span className="flex gap-1">{a.isFinalProject && <span className="badge bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("course.final")}</span>}{a.isAdvanced && <span className="badge bg-navy-100 dark:bg-navy-800">{t("practice.advanced")}</span>}</span>
                  </Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-3 text-lg font-bold">{t("course.quizzes")}</h3>
              <ul className="space-y-2">
                {c.tests.map((x) => (
                  <li key={x.id}><Link to={`/tests/${x.id}`} className="card card-hover flex items-center justify-between p-3 text-sm">
                    <span>📝 {pick(x, "title")}</span>
                    {x.isFinal && <span className="badge bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("course.final")}</span>}
                  </Link></li>
                ))}
              </ul>
            </div>
          </section>
        </div>
        <aside className="space-y-4">
          {c.completion && (
            <div className="card p-5">
              <div className="mb-2 flex items-center justify-between"><span className="font-semibold">{t("course.progress")}</span><span className="font-serif text-2xl font-bold text-gold-600">{c.completion.progressPct}%</span></div>
              <Progress value={c.completion.progressPct} />
              <div className="mt-4 text-xs font-semibold uppercase tracking-wider muted">{t("course.requirements")}</div>
              <ul className="mt-2 space-y-1.5 text-sm">
                <li>{c.completion.lessonsDone === c.completion.lessonsTotal ? "✅" : "⬜"} {t("cert.lessons")}: {c.completion.lessonsDone}/{c.completion.lessonsTotal}</li>
                <li>{c.completion.finalTestsPassed === c.completion.finalTestsTotal ? "✅" : "⬜"} {t("cert.finalTests")}: {c.completion.finalTestsPassed}/{c.completion.finalTestsTotal}</li>
                <li>{c.completion.finalProjectsAccepted === c.completion.finalProjectsTotal ? "✅" : "⬜"} {t("cert.finalProjects")}: {c.completion.finalProjectsAccepted}/{c.completion.finalProjectsTotal}</li>
              </ul>
              {c.completion.complete && <Link to="/certificates" className="btn-gold mt-4 w-full">🎓 {t("cert.get")}</Link>}
            </div>
          )}
          <div className="card p-5 text-sm">
            <div className="mb-3 font-semibold">PA</div>
            <ul className="space-y-2 muted">
              <li>▶ {t("lesson.video")}</li><li>📄 {c.lessons.length} {t("course.lessons")}</li><li>💻 {c.assignments.length} {t("course.tasks")}</li><li>📝 {c.tests.length} {t("course.tests")}</li><li>🎯 {t("course.finalProject")}</li><li>📜 {t("nav.certificates")}</li>
            </ul>
          </div>
        </aside>
      </Container>
    </>
  );
}

interface TestT { id: string; titleRu: string; titleTg: string; passingScore: number; isFinal: boolean; course: { slug: string; titleRu: string; titleTg: string }; questions: { qRu: string; qTg: string; optionsRu: string[]; optionsTg: string[] }[]; results: { score: number; passed: boolean; createdAt: string }[] }

export function TestPage() {
  const { id } = useParams();
  const { t, locale } = useI18n();
  const { data: test, error, loading, reload } = useAsync(() => api.get<TestT>(`/tests/${id}`), [id]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<{ score: number; passed: boolean; correctAnswers: number[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (loading) return <PageLoader />;
  if (error instanceof ApiError && error.status === 402) return <Container><LockedCard /></Container>;
  if (!test) return <Container><ErrorBox error={error} /></Container>;
  const L = locale === "tg" ? "Tg" : "Ru";
  const submit = async () => {
    setBusy(true); setErr(null);
    try { setResult(await api.post(`/tests/${test.id}/submit`, { answers: test.questions.map((_, i) => answers[i] ?? -1) })); reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container className="max-w-3xl">
      <Link to={`/courses/${test.course.slug}`} className="text-sm muted hover:text-gold-600">← {test.course[`title${L}`]}</Link>
      <PageHeader eyebrow={test.isFinal ? t("course.final") : t("course.quizzes")} title={test[`title${L}`]} subtitle={`${t("test.passing")}: ${test.passingScore}%`} />
      {result && (
        <div className={`mb-6 rounded-2xl p-6 text-center ${result.passed ? "bg-emerald-50 dark:bg-emerald-950/40" : "bg-gold-100/60 dark:bg-gold-600/15"}`}>
          <div className="font-serif text-5xl font-bold">{result.score}%</div>
          <div className="mt-2 font-semibold">{result.passed ? `🎉 ${t("test.passed")}` : t("test.failed")}</div>
        </div>
      )}
      <ol className="space-y-4">
        {test.questions.map((q, i) => (
          <li key={i} className="card p-5">
            <div className="mb-3 font-semibold"><span className="mr-2 text-gold-600">{i + 1}.</span>{q[`q${L}`]}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q[`options${L}`].map((o, j) => {
                const chosen = answers[i] === j;
                const correct = result && result.correctAnswers[i] === j;
                const wrong = result && chosen && !correct;
                return (
                  <button key={j} disabled={!!result} onClick={() => { const a = [...answers]; a[i] = j; setAnswers(a); }}
                    className={`rounded-xl border px-4 py-2.5 text-left text-sm transition ${correct ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : wrong ? "border-red-400 bg-red-50 dark:bg-red-950/40" : chosen ? "border-gold-500 bg-gold-100/60 dark:bg-gold-600/15" : "border-navy-100 hover:border-gold-400 dark:border-navy-700"}`}>
                    <code className="font-mono">{o}</code>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <ErrorBox error={err} />
      <div className="mt-6 flex justify-end gap-2">
        {result ? <button className="btn-outline" onClick={() => { setResult(null); setAnswers([]); }}>{t("test.again")}</button>
          : <button className="btn-gold" disabled={busy || answers.filter((a) => a !== undefined).length < test.questions.length} onClick={submit}>{busy ? <Spinner /> : t("test.submit")}</button>}
      </div>
      {test.results.length > 0 && !result && <Notice>{t("test.score")}: {test.results.map((r) => `${r.score}%`).join(" · ")}</Notice>}
    </Container>
  );
}
