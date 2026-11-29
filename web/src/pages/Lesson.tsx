import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n } from "../i18n";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../lib/hooks";
import type { Course } from "../lib/types";
import { Container } from "../components/Layout";
import { ErrorBox, LockedCard, Markdown, PageLoader, Spinner } from "../components/ui";
import { CodeEditor, type EditorLang } from "../components/CodeEditor";

interface LessonT {
  id: string; courseId: string; order: number; titleRu: string; titleTg: string; contentRu: string; contentTg: string; videoUrl: string | null; exampleCode: string | null;
  language: EditorLang; durationMin: number; prevId: string | null; nextId: string | null; completed: boolean;
  course: Course; assignments: { id: string; titleRu: string; titleTg: string }[]; tests: { id: string; titleRu: string; titleTg: string }[];
}

function Video({ url }: { url: string }) {
  const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/.exec(url);
  if (yt) return <iframe className="aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} title="video" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />;
  return <video className="aspect-video w-full rounded-xl bg-black" src={url} controls preload="metadata" />;
}

export default function LessonPage() {
  const { id } = useParams();
  const { t, pick } = useI18n();
  const nav = useNavigate();
  const { data: l, error, loading, reload } = useAsync(() => api.get<LessonT>(`/lessons/${id}`), [id]);
  const started = useRef(Date.now());
  const [busy, setBusy] = useState(false);
  useEffect(() => { started.current = Date.now(); }, [id]);
  if (loading) return <PageLoader />;
  if (error instanceof ApiError && error.status === 402) return <Container><LockedCard /></Container>;
  if (!l) return <Container><ErrorBox error={error} /></Container>;
  const complete = async () => {
    setBusy(true);
    try {
      await api.post(`/lessons/${l.id}/complete`, { timeSpentSec: Math.min(86_400, Math.round((Date.now() - started.current) / 1000)) });
      if (l.nextId) nav(`/lessons/${l.nextId}`); else reload();
    } finally { setBusy(false); }
  };
  return (
    <Container className="max-w-4xl">
      <Link to={`/courses/${l.course.slug}`} className="text-sm muted hover:text-gold-600">← {pick(l.course, "title")}</Link>
      <div className="mt-3 mb-6 animate-fade-up">
        <div className="eyebrow">{t("course.lessons")} {l.order} · {l.durationMin} {t("common.minutes")}</div>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{pick(l, "title")}</h1>
      </div>
      <section className="mb-8">
        {l.videoUrl ? <Video url={l.videoUrl} /> : <div className="grid aspect-[21/9] place-items-center rounded-xl border border-dashed border-navy-100 bg-navy-50/50 p-6 text-center text-sm muted dark:border-navy-700 dark:bg-navy-900">▶ {t("lesson.noVideo")}</div>}
      </section>
      <article className="card p-6 sm:p-8"><Markdown text={pick(l, "content")} /></article>
      {l.exampleCode && (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">{t("lesson.example")}</h2>
            {l.language !== "html" && <Link to={`/playground?lang=${l.language}&code=${encodeURIComponent(l.exampleCode)}`} className="btn-outline text-xs">{t("lesson.tryIt")} →</Link>}</div>
          <CodeEditor value={l.exampleCode} language={l.language} readOnly height="auto" />
        </section>
      )}
      {(l.assignments.length > 0 || l.tests.length > 0) && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-bold">{t("lesson.practice")}</h2>
          <div className="flex flex-wrap gap-2">
            {l.assignments.map((a) => <Link key={a.id} to={`/practice/${a.id}`} className="btn-outline">💻 {pick(a, "title")}</Link>)}
            {l.tests.map((x) => <Link key={x.id} to={`/tests/${x.id}`} className="btn-outline">📝 {pick(x, "title")}</Link>)}
          </div>
        </section>
      )}
      <div className="mt-10 flex flex-col-reverse items-stretch gap-3 border-t border-navy-100 pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-navy-800">
        <div className="flex gap-2">
          {l.prevId && <Link to={`/lessons/${l.prevId}`} className="btn-ghost">← {t("lesson.prev")}</Link>}
          {l.nextId && <Link to={`/lessons/${l.nextId}`} className="btn-ghost">{t("lesson.next")} →</Link>}
        </div>
        {l.completed ? <span className="btn bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">✓ {t("lesson.done")}</span>
          : <button onClick={complete} disabled={busy} className="btn-gold">{busy ? <Spinner /> : `✓ ${t("lesson.markDone")}`}</button>}
      </div>
    </Container>
  );
}

