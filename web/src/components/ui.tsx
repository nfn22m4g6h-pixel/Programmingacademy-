import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { useI18n } from "../i18n";

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block size-5 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} role="status" aria-label="loading" />;
}

export function PageLoader() {
  return <div className="flex min-h-[40vh] items-center justify-center text-gold-500"><Spinner className="size-8" /></div>;
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { errMsg, t } = useI18n();
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" role="alert">
      {errMsg(error)}
      {onRetry && <button className="ml-3 underline" onClick={onRetry}>{t("common.retry")}</button>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "success"; children: ReactNode }) {
  const c = { info: "border-navy-100 bg-navy-50 text-navy-800 dark:border-navy-700 dark:bg-navy-800/50 dark:text-navy-100", warn: "border-gold-300 bg-gold-100/60 text-navy-900 dark:border-gold-600 dark:bg-gold-600/15 dark:text-gold-100", success: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100" }[tone];
  return <div className={`rounded-xl border p-3 text-sm ${c}`}>{children}</div>;
}

export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  return <div className="rounded-2xl border border-dashed border-navy-100 p-10 text-center text-sm muted dark:border-navy-700">{children ?? t("common.empty")}</div>;
}

export function Progress({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-navy-100 dark:bg-navy-800 ${className}`}>
      <div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300 transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div>
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-3xl font-bold text-navy-900 sm:text-4xl dark:text-white">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Markdown({ text }: { text: string }) {
  const html = DOMPurify.sanitize(marked.parse(text ?? "", { async: false }) as string);
  return <div className="prose-pa" dangerouslySetInnerHTML={{ __html: html }} />;
}

const STATUS_TONE: Record<string, string> = {
  ACCEPTED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200", OK: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  SUCCEEDED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200", ACTIVE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  PENDING: "bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300", CANCELED: "bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300",
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge ${STATUS_TONE[status] ?? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"}`}>{label ?? status}</span>;
}

export function PlanBadge({ plan }: { plan: string }) {
  const tone = plan === "FREE" ? "bg-navy-100 text-navy-800 dark:bg-navy-800 dark:text-navy-100" : "bg-gradient-to-r from-gold-500 to-gold-300 text-navy-950";
  return <span className={`badge ${tone}`}>{plan}</span>;
}

export function LockedCard({ text }: { text?: string }) {
  const { t } = useI18n();
  return (
    <div className="card flex flex-col items-center gap-4 p-10 text-center">
      <div className="grid size-14 place-items-center rounded-full bg-gold-100 text-2xl dark:bg-gold-600/20">🔒</div>
      <p className="max-w-md muted">{text ?? t("err.PLAN_UPGRADE_REQUIRED")}</p>
      <Link to="/pricing" className="btn-gold">{t("common.upgrade")}</Link>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className={`card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-6 sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"} animate-fade-up`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="btn-ghost px-2 py-1" onClick={onClose} aria-label="close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl dark:bg-gold-500 dark:text-navy-950 animate-fade-up">{msg}</div> : null;
  return { toast: setMsg, toastNode: node };
}

export function Stat({ label, value, icon }: { label: string; value: ReactNode; icon?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider muted">{label}</span>
        {icon && <span className="text-xl">{icon}</span>}
      </div>
      <div className="mt-2 font-serif text-3xl font-bold text-navy-900 dark:text-white">{value}</div>
    </div>
  );
}
