import { Link, useParams } from "react-router-dom";
import { useI18n } from "../i18n";
import { Container } from "../components/Layout";
import { Markdown, Notice } from "../components/ui";
import { LEGAL, LEGAL_DRAFT, LEGAL_VERSION } from "./legal-content";

export default function Legal() {
  const { doc } = useParams();
  const { locale, t } = useI18n();
  const entry = LEGAL[(doc as keyof typeof LEGAL) ?? "terms"];
  if (!entry) return <Container><Notice>{t("404")}</Notice></Container>;
  const text = entry[locale];
  return (
    <Container className="max-w-3xl">
      <nav className="mb-6 flex flex-wrap gap-2 text-sm">
        {(Object.keys(LEGAL) as (keyof typeof LEGAL)[]).map((k) => (
          <Link key={k} to={`/legal/${k}`} className={`rounded-full px-3 py-1 font-semibold ${k === doc ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950" : "ring-1 ring-navy-100 dark:ring-navy-700"}`}>{LEGAL[k][locale].title}</Link>
        ))}
      </nav>
      {LEGAL_DRAFT && <div className="mb-6"><Notice tone="warn">{t("legal.draft")}</Notice></div>}
      <h1 className="text-3xl font-bold sm:text-4xl">{text.title}</h1>
      <p className="mt-2 text-sm muted">{t("legal.version")}: {LEGAL_VERSION}</p>
      <article className="card mt-6 p-6 sm:p-8"><Markdown text={text.body} /></article>
    </Container>
  );
}
