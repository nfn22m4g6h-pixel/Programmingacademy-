import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n } from "../i18n";
import { api, download, ApiError } from "../lib/api";
import { useAsync, fmtDate } from "../lib/hooks";
import { useAuth } from "../lib/auth";
import { Container } from "../components/Layout";
import { Empty, ErrorBox, LockedCard, Modal, Notice, PageHeader, PageLoader, Spinner, useToast } from "../components/ui";
import { CodeEditor } from "../components/CodeEditor";

interface Template { key: string; titleRu: string; titleTg: string; promptRu: string; promptTg: string }
interface ProjectRow { id: string; title: string; isPublished: boolean; publishSlug: string | null; updatedAt: string }
interface Project extends ProjectRow { html: string; css: string; js: string; prompt: string | null; showInPortfolio: boolean; description: string | null }

export function StudioList() {
  const { t, pick, locale } = useI18n();
  const { me } = useAuth();
  const nav = useNavigate();
  const projects = useAsync(() => api.get<ProjectRow[]>("/studio/projects"));
  const templates = useAsync(() => api.get<Template[]>("/studio/templates"));
  const [open, setOpen] = useState<Template | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (me && !me.plan.webStudio) return <Container><PageHeader eyebrow="PA" title={t("studio.title")} subtitle={t("studio.subtitle")} /><LockedCard /></Container>;
  if (projects.loading) return <PageLoader />;
  const create = async () => {
    setBusy(true); setErr(null);
    try {
      const p = await api.post<Project>("/studio/projects", { title: title || pick(open, "title") || "My site" });
      const prompt = open ? (locale === "tg" ? open.promptTg : open.promptRu) : "";
      nav(`/studio/${p.id}${prompt ? `?prompt=${encodeURIComponent(prompt)}` : ""}`);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container>
      <PageHeader eyebrow="PA" title={t("studio.title")} subtitle={t("studio.subtitle")} actions={<button className="btn-gold" onClick={() => setOpen({ key: "blank", titleRu: "", titleTg: "", promptRu: "", promptTg: "" })}>+ {t("studio.newProject")}</button>} />
      <h2 className="mb-3 text-lg font-bold">{t("studio.templates")}</h2>
      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {templates.data?.map((tp) => (
          <button key={tp.key} onClick={() => { setOpen(tp); setTitle(pick(tp, "title")); }} className="card card-hover p-5 text-left">
            <div className="mb-3 h-24 rounded-xl bg-gradient-to-br from-navy-900 to-navy-700 p-3"><div className="h-2 w-1/2 rounded bg-gold-400" /><div className="mt-2 h-1.5 w-3/4 rounded bg-white/30" /><div className="mt-1 h-1.5 w-2/3 rounded bg-white/20" /><div className="mt-3 flex gap-1"><div className="h-6 flex-1 rounded bg-white/10" /><div className="h-6 flex-1 rounded bg-white/10" /><div className="h-6 flex-1 rounded bg-white/10" /></div></div>
            <div className="font-semibold">{pick(tp, "title")}</div>
            <div className="mt-1 line-clamp-2 text-xs muted">{pick(tp, "prompt")}</div>
          </button>
        ))}
      </div>
      <h2 className="mb-3 text-lg font-bold">{t("nav.projects")}</h2>
      {projects.data?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.data.map((p) => (
            <Link key={p.id} to={`/studio/${p.id}`} className="card card-hover flex items-center justify-between p-4">
              <div><div className="font-semibold">{p.title}</div><div className="text-xs muted">{fmtDate(p.updatedAt, locale)}</div></div>
              {p.isPublished && <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{t("studio.published")}</span>}
            </Link>
          ))}
        </div>
      ) : <Empty />}
      <Modal open={!!open} onClose={() => setOpen(null)} title={t("studio.newProject")}>
        <label className="label">{t("studio.projectName")}</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} autoFocus />
        <ErrorBox error={err} />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setOpen(null)}>{t("common.cancel")}</button><button className="btn-gold" onClick={create} disabled={busy}>{busy ? <Spinner /> : t("common.create")}</button></div>
      </Modal>
    </Container>
  );
}

const buildDoc = (p: { html: string; css: string; js: string }) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${p.css.replace(/<\/style/gi, "<\\/style")}</style></head><body>${p.html}<script>${p.js.replace(/<\/script/gi, "<\\/script")}<\/script></body></html>`;

export function StudioEditor() {
  const { id } = useParams();
  const { t, locale } = useI18n();
  const { data: p, error, loading, setData } = useAsync(() => api.get<Project>(`/studio/projects/${id}`), [id]);
  const ai = useAsync(() => api.get<{ configured: boolean }>("/ai/status"));
  const [tab, setTab] = useState<"html" | "css" | "js">("html");
  const [device, setDevice] = useState<"100%" | "768px" | "390px">("100%");
  const [prompt, setPrompt] = useState(() => new URLSearchParams(location.search).get("prompt") ?? "");
  const [gen, setGen] = useState<{ busy: boolean; started?: number; ms?: number }>({ busy: false });
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState<unknown>(null);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState("");
  const { toast, toastNode } = useToast();

  useEffect(() => { if (p) setPreview(buildDoc(p)); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!p) return; const h = setTimeout(() => setPreview(buildDoc(p)), 500); return () => clearTimeout(h); }, [p?.html, p?.css, p?.js]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!gen.busy) return; const h = setInterval(() => setElapsed(Math.round((Date.now() - (gen.started ?? Date.now())) / 1000)), 250); return () => clearInterval(h); }, [gen]);
  const publicUrl = useMemo(() => (p?.publishSlug ? `${location.origin}/sites/${p.publishSlug}` : null), [p?.publishSlug]);

  if (loading) return <PageLoader />;
  if (error instanceof ApiError && error.status === 402) return <Container><LockedCard /></Container>;
  if (!p) return <Container><ErrorBox error={error} /></Container>;
  const set = (k: "html" | "css" | "js" | "title", v: string) => { setData({ ...p, [k]: v }); setDirty(true); };
  const save = async () => {
    try { await api.put(`/studio/projects/${p.id}`, { title: p.title, html: p.html, css: p.css, js: p.js }); setDirty(false); toast(t("common.saved")); } catch (e) { setErr(e); }
  };
  const generate = async () => {
    setErr(null); setGen({ busy: true, started: Date.now() }); setElapsed(0);
    try {
      const r = await api.post<{ project: Project; durationMs: number }>("/studio/generate", { projectId: p.id, prompt, locale });
      setData(r.project); setDirty(false); setGen({ busy: false, ms: r.durationMs });
    } catch (e) { setErr(e); setGen({ busy: false }); }
  };
  const publish = async () => {
    try {
      if (dirty) await save();
      const r = await api.post<{ url: string; project: Project }>(`/studio/projects/${p.id}/${p.isPublished ? "unpublish" : "publish"}`);
      setData({ ...p, ...("project" in r ? r.project : (r as unknown as Project)) });
    } catch (e) { setErr(e); }
  };
  const togglePortfolio = async () => {
    const u = await api.put<Project>(`/studio/projects/${p.id}`, { showInPortfolio: !p.showInPortfolio });
    setData({ ...p, showInPortfolio: u.showInPortfolio });
  };
  return (
    <div className="mx-auto max-w-[1700px] px-4 py-5">
      {toastNode}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link to="/studio" className="btn-ghost px-2">←</Link>
        <input className="input max-w-xs font-semibold" value={p.title} onChange={(e) => set("title", e.target.value)} aria-label={t("studio.projectName")} />
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn-outline" onClick={save} disabled={!dirty}>💾 {t("common.save")}</button>
          <button className="btn-outline" onClick={() => download(`/studio/projects/${p.id}/export`, "site.zip").catch(setErr)}>⬇ {t("studio.export")}</button>
          <button className={p.isPublished ? "btn-outline" : "btn-primary"} onClick={publish}>🌐 {p.isPublished ? t("studio.unpublish") : t("studio.publish")}</button>
        </div>
      </div>
      {p.isPublished && publicUrl && <div className="mb-4"><Notice tone="success">✓ {t("studio.published")}: <a className="font-semibold underline" href={publicUrl} target="_blank" rel="noreferrer">{publicUrl}</a> <label className="ml-4 inline-flex items-center gap-1.5"><input type="checkbox" checked={p.showInPortfolio} onChange={togglePortfolio} /> {t("studio.portfolio")}</label></Notice></div>}
      <div className="card mb-4 p-4">
        {ai.data && !ai.data.configured && <div className="mb-3"><Notice tone="warn">{t("studio.aiOff")}</Notice></div>}
        <div className="flex flex-col gap-3 md:flex-row">
          <textarea className="input h-20 flex-1" placeholder={t("studio.describe")} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={3000} />
          <button className="btn-gold md:w-56" onClick={generate} disabled={gen.busy || prompt.trim().length < 10}>{gen.busy ? <><Spinner /> {t("studio.generating")} {elapsed}s</> : `✨ ${t("studio.generate")}`}</button>
        </div>
        {gen.ms !== undefined && <div className="mt-2 text-xs muted">✓ {t("studio.generatedIn")} {(gen.ms / 1000).toFixed(1)} s</div>}
        <ErrorBox error={err} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <div>
          <div className="mb-2 flex gap-1">
            {(["html", "css", "js"] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-1.5 font-mono text-sm font-semibold ${tab === k ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "muted hover:bg-navy-50 dark:hover:bg-navy-800"}`}>{k.toUpperCase()}</button>)}
          </div>
          <CodeEditor key={tab} value={p[tab]} onChange={(v) => set(tab, v)} language={tab === "js" ? "javascript" : tab} height="620px" />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">{t("studio.preview")}</span>
            <div className="flex gap-1">
              {([["100%", "🖥", "studio.desktop"], ["768px", "📱", "studio.tablet"], ["390px", "📲", "studio.mobile"]] as const).map(([w, icon, k]) => (
                <button key={w} onClick={() => setDevice(w)} title={t(k)} className={`rounded-lg px-3 py-1.5 text-sm ${device === w ? "bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950" : "hover:bg-navy-50 dark:hover:bg-navy-800"}`}>{icon}</button>
              ))}
            </div>
          </div>
          <div className="grid h-[620px] place-items-start justify-center overflow-auto rounded-xl border border-navy-100 bg-[repeating-conic-gradient(#f1f4fb_0_25%,#fff_0_50%)] bg-[length:16px_16px] dark:border-navy-700 dark:bg-navy-900">
            {/* sandbox without allow-same-origin: preview code cannot touch the platform session */}
            <iframe title="preview" sandbox="allow-scripts allow-modals allow-forms" srcDoc={preview} className="h-full bg-white shadow-xl transition-all duration-300" style={{ width: device }} />
          </div>
        </div>
      </div>
    </div>
  );
}
