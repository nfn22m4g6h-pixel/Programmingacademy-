import { useState } from "react";
import { useI18n, type TKey } from "../i18n";
import { api, download } from "../lib/api";
import { useAsync, fmtDateTime } from "../lib/hooks";
import { Container } from "../components/Layout";
import { Empty, ErrorBox, LockedCard, Modal, PageHeader, PageLoader, Progress, Spinner, StatusBadge, useToast } from "../components/ui";
import { CodeEditor } from "../components/CodeEditor";
import { ApiError } from "../lib/api";

interface Group { id: string; name: string; maxSeats: number; members: { userId: string; phone: string; name: string; joinedAt: string }[] }
interface Student { id: string; name: string; phone: string; streak: number; lessons: number; submissions: number; accepted: number; certificates: number; avgProgress: number }
interface Sub { id: string; status: string; passedTests: number; totalTests: number; code: string; language: string; createdAt: string; userId: string; user: { profile: { firstName: string; lastName: string } | null }; assignment: { titleRu: string; titleTg: string } | null; feedback: { id: string }[] }

export default function Teacher() {
  const { t, pick } = useI18n();
  const group = useAsync(() => api.get<Group | null>("/teacher/group"));
  const students = useAsync(() => api.get<Student[]>("/teacher/students"));
  const subs = useAsync(() => api.get<Sub[]>("/teacher/submissions"));
  const [tab, setTab] = useState<"students" | "subs" | "group">("students");
  const [phone, setPhone] = useState("+992 ");
  const [groupName, setGroupName] = useState("");
  const [fb, setFb] = useState<Sub | null>(null);
  const [msg, setMsg] = useState("");
  const [rating, setRating] = useState(5);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const { toast, toastNode } = useToast();
  if (group.loading) return <PageLoader />;
  if (group.error instanceof ApiError && group.error.status === 402) return <Container><PageHeader title={t("teacher.title")} /><LockedCard /></Container>;
  const g = group.data;
  const sendFeedback = async () => {
    if (!fb) return;
    setBusy(true); setErr(null);
    try { await api.post("/teacher/feedback", { studentId: fb.userId, submissionId: fb.id, message: msg, rating }); setFb(null); setMsg(""); subs.reload(); toast(t("common.saved")); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container>
      {toastNode}
      <PageHeader eyebrow="PA Business" title={t("teacher.title")} actions={<button className="btn-outline" onClick={() => download("/teacher/reports/students.csv", "students-report.csv").catch(setErr)}>⬇ {t("teacher.report")}</button>} />
      <ErrorBox error={err} />
      <div className="mb-5 flex gap-1 border-b border-navy-100 dark:border-navy-800">
        {([["students", "teacher.students"], ["subs", "teacher.submissions"], ["group", "teacher.group"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? "border-gold-500" : "border-transparent muted"}`}>{t(l)}</button>)}
      </div>
      {tab === "students" && (!students.data?.length ? <Empty /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs uppercase muted"><tr className="border-b border-navy-100 dark:border-navy-800"><th className="p-3">{t("oly.name")}</th><th className="p-3">{t("teacher.progress")}</th><th className="p-3">{t("cert.lessons")}</th><th className="p-3">{t("dash.solved")}</th><th className="p-3">🔥</th><th className="p-3">🎓</th></tr></thead>
            <tbody>{students.data.map((s) => (
              <tr key={s.id} className="border-b border-navy-100 last:border-0 dark:border-navy-800">
                <td className="p-3"><div className="font-semibold">{s.name}</div><div className="text-xs muted">{s.phone}</div></td>
                <td className="w-40 p-3"><Progress value={s.avgProgress} /><span className="text-xs">{s.avgProgress}%</span></td>
                <td className="p-3">{s.lessons}</td><td className="p-3">{s.accepted}/{s.submissions}</td><td className="p-3">{s.streak}</td><td className="p-3">{s.certificates}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      {tab === "subs" && (!subs.data?.length ? <Empty /> : (
        <div className="space-y-2">
          {subs.data.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center gap-3 p-4 text-sm">
              <span className="font-semibold">{s.user.profile?.firstName} {s.user.profile?.lastName}</span>
              <span className="muted">{pick(s.assignment, "title")}</span>
              <StatusBadge status={s.status} label={t(`status.${s.status}` as TKey)} />
              <span>{s.passedTests}/{s.totalTests}</span>
              <span className="text-xs muted">{fmtDateTime(s.createdAt)}</span>
              <button className="btn-outline ml-auto text-xs" onClick={() => setFb(s)}>{s.feedback.length ? "✓ " : ""}{t("teacher.feedback")}</button>
            </div>
          ))}
        </div>
      ))}
      {tab === "group" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card space-y-3 p-6">
            <label className="label">{t("teacher.groupName")}</label>
            <div className="flex gap-2"><input className="input" defaultValue={g?.name} onChange={(e) => setGroupName(e.target.value)} /><button className="btn-primary" onClick={async () => { try { await api.post("/teacher/group", { name: groupName || g?.name || "Group" }); group.reload(); toast(t("common.saved")); } catch (e) { setErr(e); } }}>{t("common.save")}</button></div>
            {g && <>
              <label className="label mt-4">{t("teacher.addStudent")}</label>
              <div className="flex gap-2"><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /><button className="btn-gold" onClick={async () => { try { await api.post("/teacher/group/members", { phone }); setPhone("+992 "); group.reload(); students.reload(); } catch (e) { setErr(e); } }}>+</button></div>
              <div className="text-xs muted">{g.members.length}/{g.maxSeats} {t("teacher.seats")}</div>
            </>}
          </div>
          <div className="card p-6">
            {!g?.members.length ? <Empty /> : <ul className="divide-y divide-navy-100 text-sm dark:divide-navy-800">{g.members.map((m) => <li key={m.userId} className="flex items-center justify-between py-2"><span>{m.name} <span className="muted">{m.phone}</span></span><button className="text-red-600" onClick={async () => { await api.del(`/teacher/group/members/${m.userId}`); group.reload(); }}>✕</button></li>)}</ul>}
          </div>
        </div>
      )}
      <Modal open={!!fb} onClose={() => setFb(null)} title={t("teacher.feedback")} wide>
        {fb && <>
          <CodeEditor value={fb.code} language={fb.language as "cpp"} readOnly height="240px" />
          <label className="label mt-4">{t("teacher.rating")}</label>
          <div className="flex gap-1 text-2xl">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setRating(n)} className={n <= rating ? "text-gold-500" : "text-navy-100"}>★</button>)}</div>
          <label className="label mt-3">{t("teacher.message")}</label>
          <textarea className="input h-28" value={msg} onChange={(e) => setMsg(e.target.value)} />
          <div className="mt-4 flex justify-end"><button className="btn-gold" disabled={busy || msg.length < 2} onClick={sendFeedback}>{busy ? <Spinner /> : t("common.save")}</button></div>
        </>}
      </Modal>
    </Container>
  );
}
