import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getLocale, getT } from "@/lib/i18n/server";
import { KIND_LABEL, type SeoArticle } from "@/lib/seo/content";

export async function ArticlePage({
  article,
  path,
}: {
  article: SeoArticle;
  path: string;
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.date ?? "2026-11-09",
    inLanguage: locale,
    author: { "@type": "Organization", name: "Oryon" },
    publisher: { "@type": "Organization", name: "Oryon" },
    mainEntityOfPage: path,
  };
  const faqLd =
    article.faq && article.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: article.faq.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }
      : null;

  return (
    <>
      <Nav />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      )}

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <nav className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
          <Link href="/aprender" className="transition hover:text-accent">
            {t("Aprender")}
          </Link>
          <span>/</span>
          <span className="text-accent">{t(KIND_LABEL[article.kind])}</span>
        </nav>

        <header className="mt-4 border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t(article.eyebrow)}
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-[1.05] tracking-tight text-ink sm:text-[46px]">
            {t(article.title)}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(article.intro)}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
            {article.date && <span>{article.date}</span>}
            {article.readingTime && <span>{article.readingTime}</span>}
            <span>{t("lectura independiente")}</span>
          </div>
        </header>

        <div className="mt-7 flex flex-col gap-7">
          {article.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-display text-[26px] leading-tight text-ink">
                {t(section.title)}
              </h2>
              <p className="mt-2 text-[13px] leading-[1.9] text-muted">
                {t(section.body)}
              </p>
              {section.bullets && (
                <ul className="mt-3 space-y-1.5 text-[12.5px] leading-relaxed text-muted">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="relative pl-4 before:absolute before:left-0 before:top-[0.62em] before:h-1 before:w-1 before:rounded-full before:bg-accent-2/70">
                      {t(bullet)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {article.bullets && (
          <ul className="mt-6 grid gap-2 rounded-xl border border-line bg-surface p-5 text-[12.5px] leading-relaxed text-muted sm:grid-cols-2">
            {article.bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-2/70" />
                {t(bullet)}
              </li>
            ))}
          </ul>
        )}

        {article.faq && article.faq.length > 0 && (
          <section className="mt-8">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Preguntas frecuentes")}
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {article.faq.map((item) => (
                <details
                  key={item.q}
                  className="rounded-xl border border-line bg-surface px-4 py-3"
                >
                  <summary className="cursor-pointer text-[12.5px] font-medium text-ink marker:content-none">
                    {t(item.q)}
                  </summary>
                  <p className="mt-2 text-[12px] leading-relaxed text-muted">
                    {t(item.a)}
                  </p>
                </details>
              ))}
            </div>
          </section>
        )}

        <section className="mt-8 rounded-2xl border border-accent/30 bg-accent/[0.04] p-6">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {t("pruébalo con datos")}
          </p>
          <h2 className="mt-2 font-display text-[26px] leading-tight text-ink">
            {t("No te quedes en la teoría.")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            {t(
              "Ejecuta un backtest real sin registro, revisa la metodología y clona una estrategia pública para probarla en tu laboratorio.",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/#demo"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Probar la demo")}
            </Link>
            <Link
              href="/biblioteca"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Explorar estrategias")}
            </Link>
            <Link
              href="/confianza"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Metodología")}
            </Link>
          </div>
        </section>

        {article.related && article.related.length > 0 && (
          <section className="mt-8 border-t border-line pt-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Sigue leyendo")}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {article.related.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t(item.label)}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
