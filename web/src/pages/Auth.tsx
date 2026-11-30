import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useI18n } from "../i18n";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { LogoMark } from "../components/Logo";
import { ErrorBox, Notice, Spinner } from "../components/ui";

function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <LogoMark size={64} />
          <h1 className="mt-4 text-3xl font-bold">{title}</h1>
          <div className="mt-1 text-xs font-bold tracking-[0.3em] text-gold-600 dark:text-gold-400">{t("slogan")}</div>
        </div>
        <div className="card p-6 sm:p-8">{children}</div>
        {footer && <div className="mt-5 text-center text-sm muted">{footer}</div>}
      </div>
    </div>
  );
}

type ChannelStatus = { provider: string; configured: boolean; developmentOnly: boolean };
function useOtpChannels() {
  const [s, setS] = useState<{ sms: ChannelStatus; email: ChannelStatus } | null>(null);
  useEffect(() => { api.get<{ sms: ChannelStatus; email: ChannelStatus }>("/auth/otp-channels").then(setS).catch(() => undefined); }, []);
  return s;
}

function PhoneInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div>
      <label className="label" htmlFor="phone">{t("auth.phone")}</label>
      <input id="phone" className="input text-base tracking-wide" type="tel" inputMode="tel" autoComplete="tel" placeholder="+992 90 123 45 67" value={value} onChange={(e) => onChange(e.target.value)} required />
      <p className="mt-1 text-xs muted">{t("auth.phoneHint")}</p>
    </div>
  );
}

/** Step 1+2 shared by registration and password reset: request a code (SMS or email), verify it → verifyToken. */
function OtpFlow({ purpose, onVerified }: { purpose: "REGISTER" | "RESET_PASSWORD"; onVerified: (token: string, phone: string) => void }) {
  const { t } = useI18n();
  const ch = useOtpChannels();
  const [channel, setChannel] = useState<"sms" | "email">("email");
  const [phone, setPhone] = useState("+992 ");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => { if (cooldown <= 0) return; const h = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(h); }, [cooldown]);
  // Prefer email when it works; fall back to SMS when only SMS is configured.
  useEffect(() => { if (ch && !ch.email.configured && ch.sms.configured) setChannel("sms"); }, [ch]);
  const available = ch ? (["email", "sms"] as const).filter((c) => ch[c].configured) : [];
  const status = ch?.[channel];

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true); setErr(null);
    try { await api.post("/auth/otp/request", { phone, purpose, channel, email: channel === "email" && purpose === "REGISTER" ? email : undefined }); setSent(true); setCooldown(60); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { const r = await api.post<{ verifyToken: string }>("/auth/otp/verify", { phone, purpose, code }); onVerified(r.verifyToken, phone); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  if (ch && available.length === 0) return <Notice tone="warn">{t("auth.noChannel")}</Notice>;
  return (
    <div className="space-y-4">
      {available.length > 1 && !sent && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-navy-50 p-1 text-sm font-semibold dark:bg-navy-800" role="tablist">
          {available.map((c) => (
            <button key={c} type="button" role="tab" aria-selected={channel === c} onClick={() => setChannel(c)} className={`rounded-lg py-2 transition ${channel === c ? "bg-white shadow-sm dark:bg-navy-950" : "muted"}`}>
              {c === "email" ? `✉ ${t("auth.viaEmail")}` : `📱 ${t("auth.viaSms")}`}
            </button>
          ))}
        </div>
      )}
      {status?.developmentOnly && <Notice tone="warn">{channel === "email" ? t("auth.devEmail") : t("auth.devSms")}</Notice>}
      {!sent ? (
        <form onSubmit={send} className="space-y-4">
          <PhoneInput value={phone} onChange={setPhone} />
          {channel === "email" && purpose === "REGISTER" && (
            <div>
              <label className="label" htmlFor="email">{t("auth.email")}</label>
              <input id="email" className="input text-base" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <p className="mt-1 text-xs muted">{t("auth.emailHint")}</p>
            </div>
          )}
          {channel === "email" && purpose === "RESET_PASSWORD" && <p className="text-xs muted">{t("auth.resetEmailHint")}</p>}
          <ErrorBox error={err} />
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? <Spinner /> : channel === "email" ? t("auth.viaEmail") : t("auth.sendCode")}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm muted">{channel === "email" ? t("auth.codeSentEmail") : t("auth.codeSent")} <b className="text-navy-900 dark:text-white">{channel === "email" && purpose === "REGISTER" ? email : phone}</b></p>
          <div>
            <label className="label" htmlFor="code">{t("auth.code")}</label>
            <input id="code" className="input text-center font-mono text-2xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required autoFocus />
          </div>
          <ErrorBox error={err} />
          <button className="btn-primary w-full py-3" disabled={busy || code.length < 4}>{busy ? <Spinner /> : t("auth.verify")}</button>
          <div className="flex justify-between text-sm">
            <button type="button" className="muted hover:underline" onClick={() => { setSent(false); setCode(""); }}>← {t("common.back")}</button>
            <button type="button" className="font-semibold text-gold-600 disabled:opacity-40" disabled={cooldown > 0 || busy} onClick={() => send()}>{t("auth.resend")}{cooldown > 0 ? ` (${cooldown})` : ""}</button>
          </div>
        </form>
      )}
    </div>
  );
}

function Steps({ step }: { step: number }) {
  const { t } = useI18n();
  const labels = [t("auth.step1"), t("auth.step2"), t("auth.step3")];
  return (
    <ol className="mb-6 flex items-center gap-2 text-xs font-semibold">
      {labels.map((l, i) => (
        <li key={l} className="flex flex-1 items-center gap-2">
          <span className={`grid size-6 shrink-0 place-items-center rounded-full ${i <= step ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "bg-navy-100 text-navy-600 dark:bg-navy-800"}`}>{i + 1}</span>
          <span className={i <= step ? "" : "muted"}>{l}</span>
          {i < 2 && <span className="h-px flex-1 bg-navy-100 dark:bg-navy-800" />}
        </li>
      ))}
    </ol>
  );
}

export function Register() {
  const { t, locale } = useI18n();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [f, setF] = useState({ firstName: "", lastName: "", password: "", referralCode: params.get("ref") ?? "" });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api.post("/auth/register", { verifyToken: token, ...f, referralCode: f.referralCode || undefined, locale, acceptTerms: accepted });
      await refresh();
      nav("/dashboard");
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t("auth.registerTitle")} footer={<>{t("auth.haveAccount")} <Link to="/login" className="font-semibold text-gold-600">{t("nav.login")}</Link></>}>
      <Steps step={token ? 2 : 0} />
      {!token ? <OtpFlow purpose="REGISTER" onVerified={(tk) => setToken(tk)} /> : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{t("auth.firstName")}</label><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} required autoComplete="given-name" /></div>
            <div><label className="label">{t("auth.lastName")}</label><input className="input" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} required autoComplete="family-name" /></div>
          </div>
          <div><label className="label">{t("auth.password")}</label><input className="input" type="password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required autoComplete="new-password" /><p className="mt-1 text-xs muted">{t("auth.passwordHint")}</p></div>
          <div><label className="label">{t("auth.referral")}</label><input className="input uppercase" value={f.referralCode} onChange={(e) => setF({ ...f, referralCode: e.target.value })} /></div>
          <label className="flex items-start gap-2.5 text-xs leading-5 muted">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#C9A227]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} required />
            <span>{t("legal.accept")} (<Link to="/legal/terms" target="_blank" className="font-semibold text-gold-600 underline">{t("legal.terms")}</Link>, <Link to="/legal/privacy" target="_blank" className="font-semibold text-gold-600 underline">{t("legal.privacy")}</Link>, <Link to="/legal/consent" target="_blank" className="font-semibold text-gold-600 underline">{t("legal.consent")}</Link>)</span>
          </label>
          <ErrorBox error={err} />
          <button className="btn-gold w-full py-3" disabled={busy || !accepted}>{busy ? <Spinner /> : t("auth.registerTitle")}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function Login() {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [phone, setPhone] = useState("+992 ");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api.post("/auth/login", { phone, password });
      const me = await refresh();
      nav(params.get("next") || (me?.role === "ADMIN" ? "/admin" : "/dashboard"));
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t("auth.loginTitle")} footer={<>{t("auth.noAccount")} <Link to="/register" className="font-semibold text-gold-600">{t("nav.register")}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <PhoneInput value={phone} onChange={setPhone} />
        <div>
          <div className="flex items-center justify-between"><label className="label" htmlFor="pw">{t("auth.password")}</label><Link to="/forgot" className="mb-1.5 text-xs font-semibold text-gold-600">{t("auth.forgot")}</Link></div>
          <input id="pw" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </div>
        <ErrorBox error={err} />
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? <Spinner /> : t("nav.login")}</button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await api.post("/auth/password/reset", { verifyToken: token, password }); setDone(true); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t("auth.resetTitle")} footer={<Link to="/login" className="font-semibold text-gold-600">← {t("nav.login")}</Link>}>
      {done ? <Notice tone="success">{t("auth.resetDone")}</Notice> : !token ? <OtpFlow purpose="RESET_PASSWORD" onVerified={(tk) => setToken(tk)} /> : (
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">{t("auth.newPassword")}</label><input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /><p className="mt-1 text-xs muted">{t("auth.passwordHint")}</p></div>
          <ErrorBox error={err} />
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? <Spinner /> : t("common.save")}</button>
        </form>
      )}
    </AuthShell>
  );
}
