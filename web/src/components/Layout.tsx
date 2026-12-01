import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Logo, LogoMark } from "./Logo";
import { useI18n, type TKey } from "../i18n";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/hooks";
import { api } from "../lib/api";
import { PageLoader, PlanBadge } from "./ui";
import { ErrorBoundary } from "./ErrorBoundary";

function LangSwitch() {
  const { locale, setLocale } = useI18n();
  const { me, refresh } = useAuth();
  const set = async (l: "ru" | "tg") => {
    setLocale(l);
    if (me) { await api.put("/me/profile", { locale: l }).catch(() => undefined); refresh(); }
  };
  return (
    <div className="flex rounded-lg border border-navy-100 p-0.5 text-xs font-bold dark:border-navy-700" role="group" aria-label="language">
      {(["ru", "tg"] as const).map((l) => (
        <button key={l} onClick={() => set(l)} className={`rounded-md px-2 py-1 uppercase transition ${locale === l ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "muted hover:text-navy-900 dark:hover:text-white"}`}>
          {l === "ru" ? "РУ" : "ТҶ"}
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { dark, toggle } = useTheme();
  const { t } = useI18n();
  return (
    <button onClick={toggle} className="btn-ghost size-9 p-0" title={dark ? t("theme.light") : t("theme.dark")} aria-label={dark ? t("theme.light") : t("theme.dark")}>
      {dark ? "☀" : "☾"}
    </button>
  );
}

interface SearchRes { courses: { slug: string; titleRu: string; titleTg: string }[]; lessons: { id: string; titleRu: string; titleTg: string; course: { titleRu: string; titleTg: string } }[]; olympiads: { slug: string; titleRu: string; titleTg: string }[] }
function Search() {
  const { t, pick } = useI18n();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<SearchRes | null>(null);
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const h = setTimeout(() => api.get<SearchRes>(`/public/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => setRes(null)), 250);
    return () => clearTimeout(h);
  }, [q]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setRes(null); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const go = (to: string) => { setQ(""); setRes(null); nav(to); };
  const empty = res && !res.courses.length && !res.lessons.length && !res.olympiads.length;
  return (
    <div className="relative w-full" ref={box}>
      <input className="input py-2 pl-9" placeholder={t("nav.search")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} />
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 muted">⌕</span>
      {res && (
        <div className="card absolute left-0 right-0 top-full z-40 mt-2 max-h-96 overflow-y-auto p-2 text-sm">
          {empty && <div className="p-3 muted">{t("common.empty")}</div>}
          {res.courses.map((c) => <button key={c.slug} onClick={() => go(`/courses/${c.slug}`)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-navy-50 dark:hover:bg-navy-800">📘 {pick(c, "title")}</button>)}
          {res.lessons.map((l) => <button key={l.id} onClick={() => go(`/lessons/${l.id}`)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-navy-50 dark:hover:bg-navy-800">📄 {pick(l, "title")} <span className="muted">· {pick(l.course, "title")}</span></button>)}
          {res.olympiads.map((o) => <button key={o.slug} onClick={() => go(`/olympiads/${o.slug}`)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-navy-50 dark:hover:bg-navy-800">🏆 {pick(o, "title")}</button>)}
        </div>
      )}
    </div>
  );
}

const MAIN_NAV: [string, TKey][] = [["/courses", "nav.courses"], ["/practice", "nav.practice"], ["/studio", "nav.studio"], ["/assistant", "nav.assistant"], ["/olympiads", "nav.olympiads"], ["/pricing", "nav.pricing"]];

function UserMenu() {
  const { me, logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  if (!me) return null;
  const items: [string, TKey][] = [["/dashboard", "nav.dashboard"], ["/profile", "nav.profile"], ["/subscription", "nav.subscription"], ["/certificates", "nav.certificates"], ["/achievements", "nav.achievements"], ["/history", "nav.history"], ["/projects", "nav.projects"], ["/feedback", "nav.feedback"]];
  if (me.role !== "STUDENT" || me.plan.teacherDashboard) items.push(["/teacher", "nav.teacher"]);
  if (me.role === "ADMIN") items.push(["/admin", "nav.admin"]);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-navy-50 dark:hover:bg-navy-800" aria-haspopup="menu">
        <span className="grid size-8 place-items-center rounded-full bg-navy-900 text-xs font-bold text-gold-400 ring-2 ring-gold-500/40">{me.profile.firstName[0]}{me.profile.lastName[0]}</span>
        <PlanBadge plan={me.plan.key} />
      </button>
      {open && (
        <div className="card absolute right-0 top-full z-40 mt-2 w-60 p-2 text-sm animate-fade-up" role="menu">
          <div className="px-3 py-2">
            <div className="font-semibold">{me.profile.firstName} {me.profile.lastName}</div>
            <div className="text-xs muted">{me.phone}</div>
          </div>
          <div className="my-1 h-px bg-navy-100 dark:bg-navy-800" />
          {items.map(([to, k]) => <Link key={to} to={to} className="block rounded-lg px-3 py-2 hover:bg-navy-50 dark:hover:bg-navy-800">{t(k)}</Link>)}
          <div className="my-1 h-px bg-navy-100 dark:bg-navy-800" />
          <button className="block w-full rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40" onClick={async () => { await logout(); nav("/"); }}>{t("nav.logout")}</button>
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { t } = useI18n();
  const { me } = useAuth();
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMobile(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const navCls = ({ isActive }: { isActive: boolean }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "text-navy-900 bg-gold-100/70 dark:bg-gold-500/15 dark:text-gold-300" : "text-navy-700 hover:text-navy-900 dark:text-navy-100/80 dark:hover:text-white"}`;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-navy-100/80 bg-ivory/85 backdrop-blur-lg dark:border-navy-800 dark:bg-navy-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Link to={me ? "/dashboard" : "/"} className="shrink-0" aria-label="Programming Academy"><span className="hidden sm:block xl:hidden min-[1800px]:block"><Logo /></span><span className="sm:hidden xl:block min-[1800px]:hidden"><LogoMark size={36} /></span></Link>
          <nav className="hidden items-center gap-0.5 xl:flex">{MAIN_NAV.map(([to, k]) => <NavLink key={to} to={to} className={navCls}>{t(k)}</NavLink>)}</nav>
          <div className="ml-auto hidden w-64 lg:block"><Search /></div>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <LangSwitch />
            <ThemeToggle />
            {me ? (
              <>
                <Link to="/notifications" className="btn-ghost relative size-9 p-0" aria-label={t("nav.notifications")}>
                  🔔{me.unreadNotifications > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">{me.unreadNotifications}</span>}
                </Link>
                <span className="hidden sm:block"><UserMenu /></span>
              </>
            ) : (
              <span className="hidden gap-2 sm:flex">
                <Link to="/login" className="btn-ghost">{t("nav.login")}</Link>
                <Link to="/register" className="btn-primary">{t("nav.register")}</Link>
              </span>
            )}
            <button className="btn-ghost size-9 p-0 xl:hidden" onClick={() => setMobile(!mobile)} aria-label="menu" aria-expanded={mobile}>☰</button>
          </div>
        </div>
        {mobile && (
          <div className="border-t border-navy-100 px-4 pb-4 pt-3 xl:hidden dark:border-navy-800 animate-fade-up">
            <div className="mb-3 lg:hidden"><Search /></div>
            <nav className="grid grid-cols-2 gap-1">
              {MAIN_NAV.map(([to, k]) => <NavLink key={to} to={to} className={navCls}>{t(k)}</NavLink>)}
              {me && <NavLink to="/dashboard" className={navCls}>{t("nav.dashboard")}</NavLink>}
              {me && <NavLink to="/profile" className={navCls}>{t("nav.profile")}</NavLink>}
              {me && <NavLink to="/subscription" className={navCls}>{t("nav.subscription")}</NavLink>}
              {me && <NavLink to="/certificates" className={navCls}>{t("nav.certificates")}</NavLink>}
              {me && (me.role !== "STUDENT" || me.plan.teacherDashboard) && <NavLink to="/teacher" className={navCls}>{t("nav.teacher")}</NavLink>}
              {me?.role === "ADMIN" && <NavLink to="/admin" className={navCls}>{t("nav.admin")}</NavLink>}
            </nav>
            {!me && <div className="mt-3 grid grid-cols-2 gap-2"><Link to="/login" className="btn-outline">{t("nav.login")}</Link><Link to="/register" className="btn-primary">{t("nav.register")}</Link></div>}
            {me && <div className="mt-3 sm:hidden"><UserMenu /></div>}
          </div>
        )}
      </header>
      <main className="flex-1"><ErrorBoundary resetKey={loc.pathname} title={t("err.pageTitle")} text={t("err.pageText")} reload={t("err.reload")} home={t("nav.home")}><Outlet /></ErrorBoundary></main>
      <Footer />
    </div>
  );
}

function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-16 border-t border-navy-100 bg-navy-950 text-navy-100 dark:border-navy-800">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3"><LogoMark size={44} /><div><div className="font-serif text-lg font-bold text-white">Programming Academy 2.4</div><div className="text-xs tracking-[0.3em] text-gold-400">{t("slogan")}</div></div></div>
          <p className="mt-4 max-w-sm text-sm text-navy-100/70">{t("footer.about")}</p>
        </div>
        <div className="text-sm">
          <div className="mb-3 font-semibold text-white">{t("nav.courses")}</div>
          <ul className="space-y-2 text-navy-100/70">
            <li><Link to="/courses" className="hover:text-gold-400">C++ · C#</Link></li>
            <li><Link to="/courses" className="hover:text-gold-400">HTML · CSS · JavaScript</Link></li>
            <li><Link to="/courses" className="hover:text-gold-400">TypeScript · React</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <div className="mb-3 font-semibold text-white">Academy</div>
          <ul className="space-y-2 text-navy-100/70">
            <li><Link to="/olympiads" className="hover:text-gold-400">{t("nav.olympiads")}</Link></li>
            <li><Link to="/pricing" className="hover:text-gold-400">{t("nav.pricing")}</Link></li>
            <li><Link to="/verify" className="hover:text-gold-400">{t("footer.verify")}</Link></li>
            <li><Link to="/legal/terms" className="hover:text-gold-400">{t("legal.terms")}</Link></li>
            <li><Link to="/legal/privacy" className="hover:text-gold-400">{t("legal.privacy")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-800 py-4 text-center text-xs text-navy-100/50">© {new Date().getFullYear()} Programming Academy 2.4 International. {t("footer.rights")}</div>
    </footer>
  );
}

export function Protected({ children, roles }: { children: ReactNode; roles?: ("STUDENT" | "TEACHER" | "ADMIN")[] }) {
  const { me, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (roles && !roles.includes(me.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export const Container = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`mx-auto max-w-7xl px-4 py-8 sm:py-10 ${className}`}>{children}</div>;
