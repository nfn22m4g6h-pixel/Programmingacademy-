import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { api, tjs } from "../lib/api";
import { useAsync, fmtDate, fmtDateTime } from "../lib/hooks";
import { useAuth } from "../lib/auth";
import type { Plan, PlanKey } from "../lib/types";
import { Container } from "../components/Layout";
import { uuid } from "../lib/browser";
import { Empty, ErrorBox, Notice, PageHeader, PageLoader, PlanBadge, Spinner, StatusBadge, useToast } from "../components/ui";

interface Provider { key: string; name: string; ready: boolean; state: string; note: string }
interface PlansResp { plans: Plan[]; providers: Provider[] }
const FEATURES: Record<PlanKey, number> = { FREE: 3, PRO: 5, PREMIUM: 5, BUSINESS: 5 };

export function Pricing() {
  const { t } = useI18n();
  const { me } = useAuth();
  const { data, loading } = useAsync(() => api.get<PlansResp>("/subscriptions/plans"));
  if (loading || !data) return <PageLoader />;
  return (
    <Container>
      <div className="mx-auto mb-12 max-w-2xl text-center animate-fade-up">
        <div className="eyebrow mb-3">PA Premium</div>
        <h1 className="text-4xl font-bold sm:text-5xl">{t("pricing.title")}</h1>
        <p className="mt-3 muted">{t("pricing.sub")}</p>
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {data.plans.map((p, i) => {
          const featured = p.key === "PREMIUM";
          const current = me?.plan.key === p.key;
          return (
            <div key={p.key} className={`relative flex flex-col rounded-3xl p-7 animate-fade-up ${featured ? "bg-navy-900 text-white shadow-2xl ring-2 ring-gold-500 xl:-translate-y-3" : "card"}`} style={{ animationDelay: `${i * 70}ms` }}>
              {featured && <span className="badge absolute -top-3 left-1/2 -translate-x-1/2 bg-gold-500 px-3 py-1 text-navy-950">★ Best</span>}
              <div className={`text-sm font-bold tracking-[0.2em] ${featured ? "text-gold-400" : "text-gold-600"}`}>{p.key}</div>
              <div className="mt-4 flex items-baseline gap-1"><span className="font-serif text-5xl font-bold">{p.priceTjs}</span><span className={featured ? "text-navy-100/70" : "muted"}>TJS / {t("pricing.month")}</span></div>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {Array.from({ length: FEATURES[p.key] }, (_, j) => <li key={j} className="flex gap-2"><span className="text-gold-500">✓</span>{t(`pf.${p.key}.${j + 1}` as TKey)}</li>)}
              </ul>
              {current ? <span className={`btn mt-8 ${featured ? "bg-white/10" : "bg-navy-50 dark:bg-navy-800"}`}>{t("pricing.current")}</span>
                : p.key === "FREE" ? <Link to={me ? "/dashboard" : "/register"} className="btn-outline mt-8">{t("home.start")}</Link>
                : <Link to={me ? `/checkout/${p.key}` : `/register`} className={`mt-8 ${featured ? "btn-gold" : "btn-primary"}`}>{t("pricing.choose")}</Link>}
            </div>
          );
        })}
      </div>
      <p className="mx-auto mt-10 max-w-2xl text-center text-xs muted">🔒 {t("checkout.secure")}</p>
    </Container>
  );
}

export function Checkout() {
  const { plan } = useParams() as { plan: PlanKey };
  const { t } = useI18n();
  const { data } = useAsync(() => api.get<PlansResp>("/subscriptions/plans"));
  const [months, setMonths] = useState<1 | 3 | 12>(1);
  const [provider, setProvider] = useState<string>("");
  const [promo, setPromo] = useState("");
  const [promoApplied, setPromoApplied] = useState<{ code: string; discountPercent: number; totalDiram: number } | null>(null);
  const [gift, setGift] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [idem] = useState(() => uuid());
  useEffect(() => { if (data && !provider) setProvider(data.providers.find((p) => p.ready)?.key ?? data.providers[0].key); }, [data, provider]);
  useEffect(() => setPromoApplied(null), [months]);
  if (!data) return <PageLoader />;
  const p = data.plans.find((x) => x.key === plan);
  if (!p || plan === "FREE") return <Container><ErrorBox error={new Error("plan")} /></Container>;
  const base = p.priceTjs * 100 * months;
  const total = promoApplied?.totalDiram ?? base;
  const applyPromo = async () => {
    setErr(null);
    try { setPromoApplied(await api.post("/payments/promo/validate", { code: promo, plan, months })); } catch (e) { setErr(e); setPromoApplied(null); }
  };
  const pay = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post<{ redirectUrl: string | null; payment: { id: string } }>("/payments/checkout", { plan, months, provider, promoCode: promoApplied?.code, gift, idempotencyKey: idem });
      if (r.redirectUrl) window.location.href = r.redirectUrl;
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container className="max-w-4xl">
      <PageHeader eyebrow="PA Premium" title={t("checkout.title")} />
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="label">{t("checkout.period")}</div>
            <div className="grid grid-cols-3 gap-2">
              {([1, 3, 12] as const).map((m) => <button key={m} onClick={() => setMonths(m)} className={`rounded-xl border p-3 text-center ${months === m ? "border-gold-500 bg-gold-100/50 dark:bg-gold-600/15" : "border-navy-100 dark:border-navy-700"}`}><div className="font-serif text-2xl font-bold">{m}</div><div className="text-xs muted">{t("checkout.months")}</div></button>)}
            </div>
          </section>
          <section className="card p-6">
            <div className="label">{t("checkout.provider")}</div>
            {!data.providers.some((x) => x.ready) && <div className="mb-3"><Notice tone="warn">{t("checkout.noProvider")}</Notice></div>}
            <div className="space-y-2">
              {data.providers.map((pr) => (
                <label key={pr.key} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${provider === pr.key ? "border-gold-500 bg-gold-100/40 dark:bg-gold-600/10" : "border-navy-100 dark:border-navy-700"} ${!pr.ready ? "opacity-60" : ""}`}>
                  <input type="radio" name="provider" checked={provider === pr.key} onChange={() => setProvider(pr.key)} disabled={!pr.ready} />
                  <span className="flex-1"><span className="font-semibold">{pr.name}</span><span className="block text-xs muted">{pr.note}</span></span>
                  {pr.state === "awaiting_configuration" && <span className="badge bg-navy-100 dark:bg-navy-800">{t("checkout.awaiting")}</span>}
                  {pr.state === "development_only" && <span className="badge bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("checkout.devOnly")}</span>}
                </label>
              ))}
            </div>
          </section>
          <section className="card p-6">
            <div className="label">{t("checkout.promo")}</div>
            <div className="flex gap-2"><input className="input uppercase" value={promo} onChange={(e) => setPromo(e.target.value)} /><button className="btn-outline" onClick={applyPromo} disabled={!promo}>{t("checkout.apply")}</button></div>
            <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} /> 🎁 {t("checkout.gift")}</label>
          </section>
        </div>
        <aside className="card h-fit p-6 md:sticky md:top-24">
          <PlanBadge plan={plan} />
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><span>{p.priceTjs} TJS × {months}</span><span>{tjs(base)}</span></div>
            {promoApplied && <div className="flex justify-between text-emerald-600"><span>{t("checkout.discount")} ({promoApplied.discountPercent}%)</span><span>−{tjs(base - promoApplied.totalDiram)}</span></div>}
            <div className="flex justify-between border-t border-navy-100 pt-3 text-lg font-bold dark:border-navy-800"><span>{t("checkout.total")}</span><span>{tjs(total)}</span></div>
          </div>
          <ErrorBox error={err} />
          <button className="btn-gold mt-5 w-full py-3" onClick={pay} disabled={busy || !data.providers.find((x) => x.key === provider)?.ready}>{busy ? <Spinner /> : `🔒 ${t("checkout.pay")}`}</button>
          <p className="mt-3 text-xs muted">{t("checkout.secure")}</p>
        </aside>
      </div>
    </Container>
  );
}

export function SandboxCheckout() {
  const { id } = useParams();
  const { t } = useI18n();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const { data: p, reload } = useAsync(() => api.get<{ id: string; plan: string; months: number; amountDiram: number; status: string; isGift: boolean; gift?: { code: string } }>(`/payments/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (!p) return <PageLoader />;
  const complete = async (approve: boolean) => {
    setBusy(true); setErr(null);
    try { await api.post(`/payments/sandbox/${p.id}/complete`, { approve }); await reload(); await refresh(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Container className="max-w-md">
      <div className="card p-8 text-center">
        <div className="badge mx-auto bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300">{t("checkout.devOnly")}</div>
        <h1 className="mt-4 text-2xl font-bold">{t("checkout.sandboxTitle")}</h1>
        <p className="mt-2 text-sm muted">{t("checkout.sandboxNote")}</p>
        <div className="my-6 rounded-xl bg-navy-50 p-4 dark:bg-navy-800"><div className="text-sm">{p.plan} × {p.months} {t("checkout.months")}{p.isGift && " 🎁"}</div><div className="font-serif text-3xl font-bold">{tjs(p.amountDiram)}</div></div>
        {p.status === "PENDING" ? (
          <div className="grid grid-cols-2 gap-2"><button className="btn-outline" onClick={() => complete(false)} disabled={busy}>{t("checkout.decline")}</button><button className="btn-gold" onClick={() => complete(true)} disabled={busy}>{busy ? <Spinner /> : t("checkout.approve")}</button></div>
        ) : p.status === "SUCCEEDED" ? (
          <div className="space-y-3"><Notice tone="success">✓ {t("checkout.success")}</Notice>{p.gift && <div className="rounded-xl border-2 border-dashed border-gold-500 p-3 font-mono text-lg font-bold">{p.gift.code}</div>}<button className="btn-primary w-full" onClick={() => nav("/subscription")}>{t("nav.subscription")} →</button></div>
        ) : <Notice tone="warn">{t("checkout.failed")} ({t(`pay.${p.status}` as TKey)})</Notice>}
        <ErrorBox error={err} />
      </div>
    </Container>
  );
}

interface SubResp { plan: Plan; active: { id: string; plan: PlanKey; status: string; currentPeriodEnd: string; cancelAtPeriodEnd: boolean } | null; gifts: { code: string; plan: string; months: number; redeemedAt: string | null }[] }
interface Payment { id: string; provider: string; status: string; plan: string; months: number; amountDiram: number; createdAt: string; isGift: boolean; gift?: { code: string; redeemedAt: string | null } | null }

export function SubscriptionPage() {
  const { t, locale } = useI18n();
  const { refresh } = useAuth();
  const sub = useAsync(() => api.get<SubResp>("/subscriptions/me"));
  const pays = useAsync(() => api.get<Payment[]>("/payments/history"));
  const [code, setCode] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const { toast, toastNode } = useToast();
  if (sub.loading) return <PageLoader />;
  const s = sub.data;
  const act = async (path: string, body?: object) => {
    setErr(null);
    try { await api.post(path, body); await Promise.all([sub.reload(), pays.reload(), refresh()]); toast(t("common.saved")); } catch (e) { setErr(e); }
  };
  return (
    <Container className="max-w-5xl">
      {toastNode}
      <PageHeader eyebrow="PA Premium" title={t("sub.title")} actions={<Link to="/pricing" className="btn-gold">{t("common.upgrade")}</Link>} />
      <ErrorBox error={err} />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <div className="text-xs uppercase muted">{t("dash.plan")}</div>
          <div className="mt-2 flex items-center gap-3"><span className="font-serif text-4xl font-bold">{s?.plan.key}</span>{s?.active && <StatusBadge status={s.active.status} />}</div>
          {s?.active ? (
            <>
              <p className="mt-2 text-sm muted">{s.active.cancelAtPeriodEnd ? t("sub.canceled") : t("sub.active")} <b>{fmtDate(s.active.currentPeriodEnd, locale)}</b></p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={`/checkout/${s.active.plan}`} className="btn-primary">{t("sub.renew")}</Link>
                {s.active.cancelAtPeriodEnd ? <button className="btn-outline" onClick={() => act("/subscriptions/resume")}>{t("sub.resume")}</button>
                  : <button className="btn-ghost text-red-600" onClick={() => confirm(t("sub.cancel") + "?") && act("/subscriptions/cancel")}>{t("sub.cancel")}</button>}
              </div>
            </>
          ) : <p className="mt-2 text-sm muted">{t("sub.none")}</p>}
        </div>
        <div className="card p-6">
          <div className="label">🎁 {t("sub.redeem")}</div>
          <div className="flex gap-2"><input className="input font-mono uppercase" placeholder="GIFT-XXXXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn-gold" disabled={code.length < 5} onClick={() => act("/subscriptions/gift/redeem", { code })}>OK</button></div>
          {!!s?.gifts.length && (
            <div className="mt-5"><div className="label">{t("sub.gifts")}</div>
              <ul className="space-y-1 text-sm">{s.gifts.map((g) => <li key={g.code} className="flex justify-between font-mono"><span>{g.code}</span><span className="muted">{g.plan}×{g.months} {g.redeemedAt ? "✓" : ""}</span></li>)}</ul></div>
          )}
        </div>
      </div>
      <h2 className="mb-3 mt-10 text-xl font-bold">{t("sub.payments")}</h2>
      {!pays.data?.length ? <Empty /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="text-left text-xs uppercase muted"><tr className="border-b border-navy-100 dark:border-navy-800"><th className="p-3">{t("common.date")}</th><th className="p-3">{t("dash.plan")}</th><th className="p-3">{t("sub.provider")}</th><th className="p-3">{t("sub.amount")}</th><th className="p-3">{t("common.status")}</th></tr></thead>
            <tbody>{pays.data.map((p) => (
              <tr key={p.id} className="border-b border-navy-100 last:border-0 dark:border-navy-800">
                <td className="p-3">{fmtDateTime(p.createdAt)}</td><td className="p-3">{p.plan} × {p.months}{p.isGift && " 🎁"}</td><td className="p-3">{p.provider}</td><td className="p-3 font-mono">{tjs(p.amountDiram)}</td>
                <td className="p-3"><StatusBadge status={p.status} label={t(`pay.${p.status}` as TKey)} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Container>
  );
}
