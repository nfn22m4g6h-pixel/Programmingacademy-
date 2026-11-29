import { Link } from "react-router-dom";
import { useI18n, type TKey } from "../i18n";
import { LogoMark } from "../components/Logo";
import { useAuth } from "../lib/auth";
import { useAsync } from "../lib/hooks";
import { api } from "../lib/api";
import type { Course } from "../lib/types";

const FEATURES: [string, TKey, TKey][] = [["🎓", "home.f1", "home.f1d"], ["⚙️", "home.f2", "home.f2d"], ["✨", "home.f3", "home.f3d"], ["🤖", "home.f4", "home.f4d"], ["🏆", "home.f5", "home.f5d"], ["📜", "home.f6", "home.f6d"]];

const SNIPPET = `#include <iostream>
using namespace std;

int main() {
    cout << "Learn. Practice. Create." << endl;
    return 0;
}`;

export default function Home() {
  const { t, pick } = useI18n();
  const { me } = useAuth();
  const { data: courses } = useAsync(() => api.get<Course[]>("/courses"));
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(#C9A227 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
        <div className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-gold-500/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:py-24 lg:grid-cols-2 [&>*]:min-w-0">
          <div className="animate-fade-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-bold tracking-[0.25em] text-gold-300">{t("slogan")}</div>
            <h1 className="font-serif text-4xl font-bold leading-[1.1] sm:text-5xl lg:text-6xl">
              {t("home.heroTitle")}
              <span className="mt-2 block bg-gradient-to-r from-gold-300 via-gold-500 to-gold-300 bg-clip-text text-transparent">2.4 International</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-100/80">{t("home.heroSub")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={me ? "/dashboard" : "/register"} className="btn-gold px-6 py-3 text-base">{me ? t("dash.continue") : t("home.start")} →</Link>
              <Link to="/courses" className="btn px-6 py-3 text-base text-white ring-1 ring-white/20 hover:bg-white/10">{t("home.explore")}</Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4">
              {[["11", "home.stat1"], ["6", "home.stat2"], ["2", "home.stat3"]].map(([n, k]) => (
                <div key={k}><div className="font-serif text-3xl font-bold text-gold-400">{n}</div><div className="text-xs uppercase tracking-wider text-navy-100/60">{t(k as TKey)}</div></div>
              ))}
            </div>
          </div>
          <div className="relative animate-fade-up [animation-delay:150ms]">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-gold-500/30 to-transparent blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy-900/90 shadow-2xl">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
                <span className="size-3 rounded-full bg-red-400/80" /><span className="size-3 rounded-full bg-gold-400/80" /><span className="size-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 font-mono text-xs text-navy-100/60">main.cpp — PA Practice Engine</span>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-sm leading-6 text-navy-50"><code>{SNIPPET}</code></pre>
              <div className="border-t border-white/10 bg-navy-950/60 px-5 py-3 font-mono text-xs">
                <span className="text-emerald-400">✓ ACCEPTED</span> <span className="text-navy-100/50">· 3/3 tests · sandbox</span>
                <div className="mt-1 text-gold-300">Learn. Practice. Create.</div>
              </div>
            </div>
            <div className="absolute -left-6 -top-8 hidden rounded-2xl border border-gold-500/30 bg-navy-900 p-4 shadow-xl sm:block"><LogoMark size={56} /></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <div className="eyebrow mb-3">Programming Academy</div>
          <h2 className="text-3xl font-bold sm:text-4xl">{t("home.featuresTitle")}</h2>
          <div className="gold-rule mx-auto mt-5 w-24" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([icon, title, desc], i) => (
            <div key={title} className="card card-hover p-6 animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="mb-4 grid size-12 place-items-center rounded-xl bg-navy-900 text-2xl ring-1 ring-gold-500/40">{icon}</div>
              <h3 className="text-lg font-bold">{t(title)}</h3>
              <p className="mt-2 text-sm muted">{t(desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {courses && (
        <section className="bg-navy-50/60 py-20 dark:bg-navy-900/40">
          <div className="mx-auto max-w-7xl px-4">
            <div className="mb-10 flex items-end justify-between">
              <div><div className="eyebrow mb-2">{t("home.tracks")}</div><h2 className="text-3xl font-bold">{t("nav.courses")}</h2></div>
              <Link to="/courses" className="btn-outline">{t("home.explore")} →</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {courses.slice(0, 8).map((c) => (
                <Link key={c.slug} to={`/courses/${c.slug}`} className="card card-hover group p-5">
                  <div className="mb-3 h-1.5 w-12 rounded-full" style={{ background: c.accentColor }} />
                  <div className="text-xs font-semibold uppercase tracking-wider muted">{t(`track.${c.track}` as TKey)}</div>
                  <div className="mt-1 font-serif text-lg font-bold group-hover:text-gold-600">{pick(c, "title")}</div>
                  {c.requiredPlan === "FREE" && <span className="badge mt-3 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{t("common.free")}</span>}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-5xl px-4 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-10 text-center text-white sm:p-14">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(201,162,39,.25),transparent_60%)]" />
          <div className="relative">
            <h2 className="text-3xl font-bold sm:text-4xl">{t("home.ctaTitle")}</h2>
            <p className="mx-auto mt-3 max-w-lg text-navy-100/80">{t("home.ctaSub")}</p>
            <Link to={me ? "/practice" : "/register"} className="btn-gold mt-8 px-8 py-3 text-base">{t("home.start")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
