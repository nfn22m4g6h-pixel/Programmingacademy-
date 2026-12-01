import { useState } from "react";
import { useI18n, type TKey } from "../../i18n";
import { api, tjs } from "../../lib/api";
import { useAsync, fmtDateTime } from "../../lib/hooks";
import { ErrorBox, Modal, Notice, PageLoader, Spinner, Stat, StatusBadge, useToast } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { copyText } from "../../lib/browser";

type Field = { key: string; type: "text" | "textarea" | "number" | "bool" | "select" | "json" | "datetime"; options?: string[]; required?: boolean };
interface Resource { path: string; label: TKey; fields: Field[]; columns: string[]; filter?: string }

const LANGS = ["cpp", "csharp", "javascript", "typescript", "html"];
const RESOURCES: Record<string, Resource> = {
  courses: { path: "courses", label: "admin.courses", columns: ["slug", "titleRu", "track", "level", "requiredPlan", "isPublished"], fields: [
    { key: "slug", type: "text", required: true }, { key: "track", type: "select", options: ["CPP", "CSHARP", "WEB"] }, { key: "level", type: "select", options: ["BEGINNER", "INTERMEDIATE", "ADVANCED", "GENERAL"] },
    { key: "titleRu", type: "text", required: true }, { key: "titleTg", type: "text", required: true }, { key: "descriptionRu", type: "textarea" }, { key: "descriptionTg", type: "textarea" },
    { key: "order", type: "number" }, { key: "requiredPlan", type: "select", options: ["FREE", "PRO", "PREMIUM", "BUSINESS"] }, { key: "accentColor", type: "text" }, { key: "isPublished", type: "bool" }] },
  lessons: { path: "lessons", label: "admin.lessons", filter: "courseId", columns: ["order", "titleRu", "language", "isPreview", "videoUrl"], fields: [
    { key: "courseId", type: "text", required: true }, { key: "order", type: "number", required: true }, { key: "titleRu", type: "text", required: true }, { key: "titleTg", type: "text", required: true },
    { key: "videoUrl", type: "text" }, { key: "language", type: "select", options: LANGS }, { key: "contentRu", type: "textarea" }, { key: "contentTg", type: "textarea" },
    { key: "exampleCode", type: "textarea" }, { key: "durationMin", type: "number" }, { key: "isPreview", type: "bool" }] },
  assignments: { path: "assignments", label: "admin.assignments", filter: "courseId", columns: ["titleRu", "language", "points", "isFinalProject", "isAdvanced"], fields: [
    { key: "courseId", type: "text", required: true }, { key: "lessonId", type: "text" }, { key: "titleRu", type: "text", required: true }, { key: "titleTg", type: "text", required: true },
    { key: "descriptionRu", type: "textarea" }, { key: "descriptionTg", type: "textarea" }, { key: "language", type: "select", options: LANGS }, { key: "starterCode", type: "textarea" },
    { key: "testCases", type: "json" }, { key: "points", type: "number" }, { key: "isFinalProject", type: "bool" }, { key: "isAdvanced", type: "bool" }] },
  tests: { path: "tests", label: "admin.tests", columns: ["titleRu", "passingScore", "isFinal", "isBasic"], fields: [
    { key: "courseId", type: "text", required: true }, { key: "lessonId", type: "text" }, { key: "titleRu", type: "text", required: true }, { key: "titleTg", type: "text", required: true },
    { key: "questions", type: "json" }, { key: "passingScore", type: "number" }, { key: "isFinal", type: "bool" }, { key: "isBasic", type: "bool" }] },
  olympiads: { path: "olympiads", label: "admin.olympiads", columns: ["slug", "titleRu", "language", "startsAt", "endsAt", "resultsFinal"], fields: [
    { key: "slug", type: "text", required: true }, { key: "titleRu", type: "text", required: true }, { key: "titleTg", type: "text", required: true }, { key: "descriptionRu", type: "textarea" }, { key: "descriptionTg", type: "textarea" },
    { key: "language", type: "select", options: ["cpp", "csharp"] }, { key: "startsAt", type: "datetime" }, { key: "endsAt", type: "datetime" }, { key: "durationMin", type: "number" }, { key: "isPublished", type: "bool" }] },
  problems: { path: "olympiad-problems", label: "admin.problems", filter: "olympiadId", columns: ["order", "titleRu", "points"], fields: [
    { key: "olympiadId", type: "text", required: true }, { key: "order", type: "number" }, { key: "titleRu", type: "text" }, { key: "titleTg", type: "text" }, { key: "statementRu", type: "textarea" }, { key: "statementTg", type: "textarea" },
    { key: "testCases", type: "json" }, { key: "points", type: "number" }, { key: "starterCode", type: "textarea" }] },
  promo: { path: "promo-codes", label: "admin.promo", columns: ["code", "discountPercent", "usedCount", "maxUses", "plan", "isActive"], fields: [
    { key: "code", type: "text", required: true }, { key: "discountPercent", type: "number", required: true }, { key: "maxUses", type: "number" }, { key: "plan", type: "select", options: ["", "PRO", "PREMIUM", "BUSINESS"] },
    { key: "validUntil", type: "datetime" }, { key: "isActive", type: "bool" }] },
};

const cell = (v: unknown) => (typeof v === "boolean" ? (v ? "✓" : "—") : v == null || v === "" ? "—" : typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? fmtDateTime(v) : String(v).slice(0, 60));

function ResourcePanel({ r }: { r: Resource }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload } = useAsync(() => api.get<{ items: Record<string, unknown>[]; total: number }>(`/admin/${r.path}?take=100${r.filter && filter ? `&${r.filter}=${filter}` : ""}`), [r.path, filter]);
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!edit) return;
    setBusy(true); setErr(null);
    try {
      const body: Record<string, unknown> = {};
      for (const f of r.fields) {
        let v = edit[f.key];
        if (v === undefined) continue;
        if (f.type === "number") v = v === "" ? undefined : Number(v);
        if (f.type === "json" && typeof v === "string") v = JSON.parse(v);
        if (f.type === "datetime" && v) v = new Date(String(v)).toISOString();
        if ((f.key === "lessonId" || f.key === "videoUrl" || f.key === "exampleCode" || f.key === "plan" || f.key === "validUntil") && v === "") v = null;
        if (v !== undefined) body[f.key] = v;
      }
      if (edit.id) await api.put(`/admin/${r.path}/${edit.id}`, body); else await api.post(`/admin/${r.path}`, body);
      setEdit(null); reload();
    } catch (e) { setErr(e instanceof SyntaxError ? new Error("JSON") : e); } finally { setBusy(false); }
  };
  const del = async (id: string) => { if (confirm(t("common.delete") + "?")) { try { await api.del(`/admin/${r.path}/${id}`); reload(); } catch (e) { setErr(e); } } };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {r.filter && <input className="input max-w-xs" placeholder={r.filter} value={filter} onChange={(e) => setFilter(e.target.value.trim())} />}
        <span className="text-sm muted">{data?.total ?? 0}</span>
        <button className="btn-gold ml-auto" onClick={() => setEdit({})}>+ {t("common.create")}</button>
      </div>
      <ErrorBox error={error || err} />
      {loading ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs uppercase muted"><tr className="border-b border-navy-100 dark:border-navy-800"><th className="p-3">id</th>{r.columns.map((c) => <th key={c} className="p-3">{c}</th>)}<th className="p-3" /></tr></thead>
            <tbody>{data?.items.map((it) => (
              <tr key={String(it.id)} className="border-b border-navy-100 last:border-0 dark:border-navy-800">
                <td className="p-3 font-mono text-[11px] muted" title={String(it.id)}><button onClick={() => copyText(String(it.id))}>{String(it.id).slice(-8)}</button></td>
                {r.columns.map((c) => <td key={c} className="p-3">{cell(it[c])}</td>)}
                <td className="whitespace-nowrap p-3 text-right"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit(it)}>{t("common.edit")}</button><button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => del(String(it.id))}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`${t(r.label)} · ${edit?.id ? t("common.edit") : t("common.create")}`} wide>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-2">
            {r.fields.map((f) => {
              const v = edit[f.key];
              const set = (nv: unknown) => setEdit({ ...edit, [f.key]: nv });
              const wide = f.type === "textarea" || f.type === "json";
              return (
                <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
                  <label className="label">{f.key}{f.required && " *"}{f.type === "json" && <span className="ml-1 normal-case muted">({t("admin.jsonHint")})</span>}</label>
                  {f.type === "bool" ? <input type="checkbox" checked={Boolean(v)} onChange={(e) => set(e.target.checked)} />
                    : f.type === "select" ? <select className="input" value={String(v ?? "")} onChange={(e) => set(e.target.value)}><option value="" />{f.options!.filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>
                    : f.type === "textarea" ? <textarea className="input h-28 font-mono text-xs" value={String(v ?? "")} onChange={(e) => set(e.target.value)} />
                    : f.type === "json" ? <textarea className="input h-40 font-mono text-xs" value={typeof v === "string" ? v : JSON.stringify(v ?? [], null, 2)} onChange={(e) => set(e.target.value)} />
                    : f.type === "datetime" ? <input className="input" type="datetime-local" value={v ? new Date(String(v)).toISOString().slice(0, 16) : ""} onChange={(e) => set(e.target.value)} />
                    : <input className="input" type={f.type === "number" ? "number" : "text"} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />}
                </div>
              );
            })}
            <div className="sm:col-span-2"><ErrorBox error={err} /></div>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className="btn-ghost" onClick={() => setEdit(null)}>{t("common.cancel")}</button><button className="btn-gold" onClick={save} disabled={busy}>{busy ? <Spinner /> : t("common.save")}</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Overview() {
  const { t } = useI18n();
  const { data, loading } = useAsync(() => api.get<{ usersByRole: Record<string, number>; newUsers30d: number; activeSubscriptions: Record<string, number>; revenueTotalTjs: number; revenue30dTjs: number; submissions30d: number; ai30d: { calls: number; inputTokens: number; outputTokens: number }; topCourses: { title: string; enrollments: number }[]; certificates: number; pendingPayments: number; signups: { day: string; n: number }[] }>("/admin/analytics"));
  if (loading || !data) return <PageLoader />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={`${t("admin.revenue")} (30d)`} value={`${data.revenue30dTjs.toLocaleString("ru-RU")} TJS`} icon="💰" />
        <Stat label={t("admin.revenue")} value={`${data.revenueTotalTjs.toLocaleString("ru-RU")} TJS`} icon="🏦" />
        <Stat label={t("admin.newUsers")} value={data.newUsers30d} icon="👥" />
        <Stat label={t("admin.pending")} value={data.pendingPayments} icon="⏳" />
        <Stat label="STUDENT / TEACHER / ADMIN" value={`${data.usersByRole.STUDENT ?? 0} / ${data.usersByRole.TEACHER ?? 0} / ${data.usersByRole.ADMIN ?? 0}`} icon="🎓" />
        <Stat label={t("admin.submissions")} value={data.submissions30d} icon="💻" />
        <Stat label={t("admin.aiCalls")} value={data.ai30d.calls} icon="🤖" />
        <Stat label={t("admin.certificates")} value={data.certificates} icon="📜" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5"><h3 className="mb-3 font-bold">{t("admin.activeSubs")}</h3><ul className="space-y-2 text-sm">{["PRO", "PREMIUM", "BUSINESS"].map((p) => <li key={p} className="flex justify-between"><span>{p}</span><b>{data.activeSubscriptions[p] ?? 0}</b></li>)}</ul></div>
        <div className="card p-5"><h3 className="mb-3 font-bold">{t("admin.topCourses")}</h3><ul className="space-y-2 text-sm">{data.topCourses.map((c) => <li key={c.title} className="flex justify-between"><span>{c.title}</span><b>{c.enrollments}</b></li>)}</ul></div>
      </div>
      <div className="card p-5"><h3 className="mb-3 font-bold">{t("admin.signups")} (30d)</h3>
        <table className="w-full text-sm"><tbody>{data.signups.map((s) => <tr key={s.day} className="border-b border-navy-100 last:border-0 dark:border-navy-800"><td className="py-1.5">{s.day}</td><td className="py-1.5 text-right font-mono">{s.n}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}

function Users() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const { data, reload } = useAsync(() => api.get<{ items: { id: string; phone: string; isActive: boolean; createdAt: string; role: { key: string }; profile: { firstName: string; lastName: string } | null; subscriptions: { plan: string }[] }[]; total: number }>(`/admin/users?q=${encodeURIComponent(q)}&role=${role}`), [q, role]);
  const [grant, setGrant] = useState<string | null>(null);
  const [g, setG] = useState({ plan: "PRO", months: 1, reason: "" });
  const [err, setErr] = useState<unknown>(null);
  const patch = async (id: string, body: object) => { try { await api.patch(`/admin/users/${id}`, body); reload(); } catch (e) { setErr(e); } };
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2"><input className="input max-w-xs" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} /><select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)}><option value="">{t("common.all")}</option><option>STUDENT</option><option>TEACHER</option><option>ADMIN</option></select><span className="self-center text-sm muted">{data?.total}</span></div>
      <ErrorBox error={err} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[800px] text-sm">
          <tbody>{data?.items.map((u) => (
            <tr key={u.id} className="border-b border-navy-100 last:border-0 dark:border-navy-800">
              <td className="p-3"><div className="font-semibold">{u.profile?.firstName} {u.profile?.lastName}</div><div className="text-xs muted">{u.phone}</div></td>
              <td className="p-3"><select className="input w-auto py-1 text-xs" value={u.role.key} onChange={(e) => patch(u.id, { role: e.target.value })}><option>STUDENT</option><option>TEACHER</option><option>ADMIN</option></select></td>
              <td className="p-3">{u.subscriptions.map((s) => s.plan).join(", ") || "FREE"}</td>
              <td className="p-3 text-xs muted">{fmtDateTime(u.createdAt)}</td>
              <td className="whitespace-nowrap p-3 text-right">
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setGrant(u.id)}>{t("admin.grant")}</button>
                <button className={`btn-ghost px-2 py-1 text-xs ${u.isActive ? "text-red-600" : "text-emerald-600"}`} onClick={() => patch(u.id, { isActive: !u.isActive })}>{u.isActive ? t("admin.block") : t("admin.unblock")}</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Modal open={!!grant} onClose={() => setGrant(null)} title={t("admin.grant")}>
        <div className="space-y-3">
          <select className="input" value={g.plan} onChange={(e) => setG({ ...g, plan: e.target.value })}><option>PRO</option><option>PREMIUM</option><option>BUSINESS</option></select>
          <input className="input" type="number" min={1} max={24} value={g.months} onChange={(e) => setG({ ...g, months: Number(e.target.value) })} />
          <input className="input" placeholder={t("admin.reason")} value={g.reason} onChange={(e) => setG({ ...g, reason: e.target.value })} />
          <button className="btn-gold w-full" disabled={g.reason.length < 3} onClick={async () => { try { await api.post("/admin/subscriptions/grant", { userId: grant, ...g }); setGrant(null); reload(); } catch (e) { setErr(e); } }}>{t("common.confirm")}</button>
        </div>
      </Modal>
    </div>
  );
}

function Payments() {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const { data, reload } = useAsync(() => api.get<{ items: { id: string; provider: string; status: string; plan: string; months: number; amountDiram: number; createdAt: string; refundReason: string | null; user: { phone: string; profile: { firstName: string; lastName: string } | null }; events: { eventId: string; signatureValid: boolean }[] }[] }>(`/admin/payments?status=${status}`), [status]);
  const [err, setErr] = useState<unknown>(null);
  const act = async (id: string, kind: "confirm" | "refund") => {
    const text = prompt(kind === "confirm" ? t("admin.reference") : t("admin.reason"));
    if (!text) return;
    try { await api.post(`/admin/payments/${id}/${kind}`, kind === "confirm" ? { reference: text } : { reason: text }); reload(); } catch (e) { setErr(e); }
  };
  return (
    <div>
      <div className="mb-4 flex gap-2">{["", "PENDING", "SUCCEEDED", "FAILED", "REFUNDED"].map((s) => <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-xs font-semibold ${status === s ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "ring-1 ring-navy-100 dark:ring-navy-700"}`}>{s || t("common.all")}</button>)}</div>
      <ErrorBox error={err} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <tbody>{data?.items.map((p) => (
            <tr key={p.id} className="border-b border-navy-100 last:border-0 dark:border-navy-800">
              <td className="p-3 text-xs">{fmtDateTime(p.createdAt)}</td>
              <td className="p-3">{p.user.profile?.firstName} {p.user.profile?.lastName}<div className="text-xs muted">{p.user.phone}</div></td>
              <td className="p-3">{p.plan}×{p.months}</td><td className="p-3 font-mono">{tjs(p.amountDiram)}</td><td className="p-3">{p.provider}</td>
              <td className="p-3"><StatusBadge status={p.status} label={t(`pay.${p.status}` as TKey)} /></td>
              <td className="p-3 text-xs muted">{p.events.map((e) => (e.signatureValid ? "✓sig" : "✗sig")).join(" ")}</td>
              <td className="whitespace-nowrap p-3 text-right">
                {p.status === "PENDING" && <button className="btn-ghost px-2 py-1 text-xs" onClick={() => act(p.id, "confirm")}>{t("admin.confirm")}</button>}
                {p.status === "SUCCEEDED" && <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => act(p.id, "refund")}>{t("admin.refund")}</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function SimpleList({ path, cols, actions }: { path: string; cols: [string, (r: Record<string, any>) => unknown][]; actions?: (r: Record<string, any>, reload: () => void) => React.ReactNode }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data, error, reload } = useAsync(() => api.get<{ items: Record<string, unknown>[] }>(`/admin/${path}?take=100`), [path]);
  return (
    <div className="card overflow-x-auto">
      <ErrorBox error={error} />
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-left text-xs uppercase muted"><tr className="border-b border-navy-100 dark:border-navy-800">{cols.map(([h]) => <th key={h} className="p-3">{h}</th>)}<th /></tr></thead>
        <tbody>{data?.items.map((r, i) => <tr key={String(r.id ?? i)} className="border-b border-navy-100 last:border-0 dark:border-navy-800">{cols.map(([h, f]) => <td key={h} className="p-3">{cell(f(r))}</td>)}<td className="whitespace-nowrap p-3 text-right">{actions?.(r, reload)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

type ChannelInfo = { provider: string; configured: boolean; developmentOnly: boolean; source?: string | null; from?: string | null };
type SystemInfo = { sms: ChannelInfo; email: ChannelInfo; ai: { configured: boolean; source: string | null; model: string }; runner: { ok: boolean; docker: boolean }; payments: { key: string; name: string; state: string; note: string }[] };

function IntegrationCard({ title, help, ok, children }: { title: string; help: string; ok: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="font-bold">{title}</h3><p className="mt-1 max-w-xl text-sm muted">{help}</p></div>
        <StatusBadge status={ok ? "OK" : "PENDING"} label={ok ? t("int.configured") : t("int.notConfigured")} />
      </div>
      {children}
    </div>
  );
}

function System() {
  const { t, errMsg } = useI18n();
  const { me } = useAuth();
  const { data, loading, reload } = useAsync(() => api.get<SystemInfo>("/admin/system"));
  const [aiKey, setAiKey] = useState("");
  const [aiMsg, setAiMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mail, setMail] = useState({ from: "", appPassword: "" });
  const [testTo, setTestTo] = useState(me?.email ?? "");
  const [mailMsg, setMailMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (loading || !data) return <PageLoader />;
  const run = async (key: string, fn: () => Promise<void>, onErr: (m: string) => void) => {
    setBusy(key);
    try { await fn(); await reload(); } catch (e) { onErr(errMsg(e)); } finally { setBusy(null); }
  };
  const row = (name: string, ok: boolean, note: string) => <li key={name} className="flex items-center justify-between gap-3 p-4"><span className="font-semibold">{name}</span><span className="flex-1 text-sm muted">{note}</span><StatusBadge status={ok ? "OK" : "PENDING"} label={ok ? "OK" : "awaiting configuration"} /></li>;
  const aiEnv = data.ai.source === "env";
  const mailEnv = data.email.source === "env";
  const mailOk = data.email.configured && !data.email.developmentOnly;
  return (
    <div className="space-y-6">
      <IntegrationCard title={t("int.ai")} help={t("int.aiHelp")} ok={data.ai.configured}>
        {aiEnv ? <Notice>{t("int.fromEnv")}</Notice> : (
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); run("ai", async () => { await api.put("/admin/settings/ai", { apiKey: aiKey }); setAiKey(""); setAiMsg({ ok: true, text: t("int.keySaved") }); }, (m) => setAiMsg({ ok: false, text: m })); }}>
            <label className="sr-only" htmlFor="ai-key">{t("int.apiKey")}</label>
            <input id="ai-key" className="input font-mono" type="password" autoComplete="off" placeholder={data.ai.configured ? "••••••••••••  (" + t("int.keepPassword") + ")" : "sk-ant-…"} value={aiKey} onChange={(e) => setAiKey(e.target.value)} />
            <button className="btn-gold shrink-0" disabled={!aiKey || busy === "ai"}>{busy === "ai" ? <Spinner /> : t("common.save")}</button>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn-outline" disabled={!data.ai.configured || busy === "ai-test"} onClick={() => run("ai-test", async () => { const r = await api.post<{ ok: boolean; model?: string; error?: string }>("/admin/settings/ai/test"); setAiMsg(r.ok ? { ok: true, text: `${t("int.keyOk")} · ${r.model}` } : { ok: false, text: t(`err.${r.error}` as TKey) }); }, (m) => setAiMsg({ ok: false, text: m }))}>{busy === "ai-test" ? <Spinner /> : t("int.check")}</button>
          {data.ai.configured && !aiEnv && <button className="btn-ghost text-red-600" onClick={() => run("ai-clear", async () => { await api.put("/admin/settings/ai", { apiKey: null }); setAiMsg(null); }, (m) => setAiMsg({ ok: false, text: m }))}>{t("int.clear")}</button>}
        </div>
        {aiMsg && <Notice tone={aiMsg.ok ? "success" : "warn"}>{aiMsg.text}</Notice>}
      </IntegrationCard>

      <IntegrationCard title={t("int.email")} help={t("int.emailHelp")} ok={mailOk}>
        {mailEnv ? <Notice>{t("int.fromEnv")}</Notice> : (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run("mail", async () => { await api.put("/admin/settings/email", { from: mail.from || data.email.from, appPassword: mail.appPassword || undefined }); setMail({ from: "", appPassword: "" }); setMailMsg({ ok: true, text: t("int.keySaved") }); }, (m) => setMailMsg({ ok: false, text: m })); }}>
            <div><label className="label" htmlFor="gmail">{t("int.gmail")}</label><input id="gmail" className="input" type="email" autoComplete="off" placeholder={data.email.from ?? "academy@gmail.com"} value={mail.from} onChange={(e) => setMail({ ...mail, from: e.target.value })} /></div>
            <div><label className="label" htmlFor="gmail-pass">{t("int.appPassword")}</label><input id="gmail-pass" className="input font-mono" type="password" autoComplete="off" placeholder={mailOk ? t("int.keepPassword") : "abcd efgh ijkl mnop"} value={mail.appPassword} onChange={(e) => setMail({ ...mail, appPassword: e.target.value })} /></div>
            <div className="sm:col-span-2"><button className="btn-gold" disabled={busy === "mail" || (!mail.from && !data.email.from) || (!mailOk && !mail.appPassword)}>{busy === "mail" ? <Spinner /> : t("common.save")}</button></div>
          </form>
        )}
        {mailOk && (
          <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); run("mail-test", async () => { await api.post("/admin/settings/email/test", { to: testTo }); setMailMsg({ ok: true, text: `${t("int.testSent")}: ${testTo}` }); }, (m) => setMailMsg({ ok: false, text: m })); }}>
            <div className="flex-1"><label className="label" htmlFor="test-to">{t("int.testTo")}</label><input id="test-to" className="input" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} required /></div>
            <button className="btn-outline shrink-0" disabled={busy === "mail-test"}>{busy === "mail-test" ? <Spinner /> : t("int.check")}</button>
            {!mailEnv && <button type="button" className="btn-ghost shrink-0 text-red-600" onClick={() => run("mail-clear", async () => { await api.put("/admin/settings/email", { from: null }); setMailMsg(null); }, (m) => setMailMsg({ ok: false, text: m }))}>{t("int.clear")}</button>}
          </form>
        )}
        {mailMsg && <Notice tone={mailMsg.ok ? "success" : "warn"}>{mailMsg.text}</Notice>}
      </IntegrationCard>

      <div>
        <h3 className="mb-3 font-bold">{t("int.status")}</h3>
        <ul className="card divide-y divide-navy-100 dark:divide-navy-800">
          {row("SMS OTP", data.sms.configured && !data.sms.developmentOnly, data.sms.provider)}
          {row("Email", mailOk, `${data.email.provider}${data.email.from ? " · " + data.email.from : ""}`)}
          {row("AI (Anthropic Claude)", data.ai.configured, data.ai.model)}
          {row("Code runner (Docker sandbox)", data.runner.ok && data.runner.docker, data.runner.ok ? "reachable" : "unreachable")}
          {data.payments.map((p) => row(p.name, p.state === "ready", `${p.state} — ${p.note}`))}
        </ul>
      </div>
    </div>
  );
}

const TABS: [string, TKey][] = [["overview", "admin.overview"], ["users", "admin.users"], ["courses", "admin.courses"], ["lessons", "admin.lessons"], ["assignments", "admin.assignments"], ["tests", "admin.tests"], ["olympiads", "admin.olympiads"], ["problems", "admin.problems"], ["certificates", "admin.certificates"], ["payments", "admin.payments"], ["subscriptions", "admin.subscriptions"], ["promo", "admin.promo"], ["projects", "admin.projects"], ["audit", "admin.audit"], ["system", "admin.system"]];

export default function Admin() {
  const { t } = useI18n();
  const [tab, setTab] = useState("overview");
  const { toast, toastNode } = useToast();
  return (
    <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-8 lg:grid-cols-[220px_1fr]">
      {toastNode}
      <aside className="lg:sticky lg:top-24 lg:h-fit">
        <h1 className="mb-4 text-2xl font-bold">{t("admin.title")}</h1>
        <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm font-medium ${tab === k ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "hover:bg-navy-50 dark:hover:bg-navy-800"}`}>{t(l)}</button>)}
        </nav>
      </aside>
      <section className="min-w-0">
        <h2 className="mb-5 text-xl font-bold">{t(TABS.find(([k]) => k === tab)![1])}</h2>
        {tab === "overview" && <Overview />}
        {tab === "users" && <Users />}
        {RESOURCES[tab] && <ResourcePanel key={tab} r={RESOURCES[tab]} />}
        {tab === "olympiads" && <div className="mt-6"><SimpleList path="olympiads" cols={[["slug", (r) => r.slug], ["participants", (r) => r._count?.participants], ["final", (r) => r.resultsFinal]]} actions={(r, reload) => <button className="btn-outline text-xs" onClick={async () => { try { const x = await api.post<{ issued: number }>(`/admin/olympiads/${r.id}/finalize`); toast(`✓ ${x.issued}`); reload(); } catch (e) { toast(String((e as Error).message)); } }}>🏆 {t("admin.finalize")}</button>} /></div>}
        {tab === "payments" && <Payments />}
        {tab === "certificates" && <SimpleList path="certificates" cols={[["number", (r) => r.number], ["student", (r) => r.studentName], ["title", (r) => r.titleRu], ["kind", (r) => r.kind], ["issued", (r) => r.issuedAt], ["revoked", (r) => r.revokedAt]]} actions={(r, reload) => !r.revokedAt && <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={async () => { const reason = prompt(t("admin.reason")); if (reason) { await api.post(`/admin/certificates/${r.id}/revoke`, { reason }); reload(); } }}>{t("admin.revoke")}</button>} />}
        {tab === "subscriptions" && <SimpleList path="subscriptions" cols={[["user", (r) => `${r.user?.profile?.firstName ?? ""} ${r.user?.phone}`], ["plan", (r) => r.plan], ["status", (r) => r.status], ["until", (r) => r.currentPeriodEnd], ["cancelAtEnd", (r) => r.cancelAtPeriodEnd]]} />}
        {tab === "projects" && <SimpleList path="projects" cols={[["title", (r) => r.title], ["user", (r) => r.user?.phone], ["kind", (r) => r.kind], ["published", (r) => r.isPublished], ["updated", (r) => r.updatedAt]]} actions={(r, reload) => r.isPublished && <><a className="btn-ghost px-2 py-1 text-xs" href={`/sites/${r.publishSlug}`} target="_blank" rel="noreferrer">🌐</a><button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={async () => { await api.post(`/admin/projects/${r.id}/unpublish`); reload(); }}>{t("studio.unpublish")}</button></>} />}
        {tab === "audit" && <SimpleList path="audit-logs" cols={[["time", (r) => r.createdAt], ["actor", (r) => r.actor?.phone], ["action", (r) => r.action], ["entity", (r) => `${r.entity}:${String(r.entityId ?? "").slice(-8)}`], ["ip", (r) => r.ip]]} />}
        {tab === "system" && <System />}
      </section>
    </div>
  );
}
