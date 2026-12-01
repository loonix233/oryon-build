import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { GLOSSARY } from "@/lib/seo/content";
import { jsonLd as jsonLdScript } from "@/lib/seo/json-ld";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata() {
  const t = await getT();
  return seoMetadata({
    path: "/glosario",
    title: t("Glosario de trading y backtesting"),
    description: t(
      "Definiciones claras de backtest, drawdown, Sharpe, slippage, correlación, fill rate y otros términos que usa Oryon.",
    ),
    eyebrow: "glosario",
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default async function GlossaryPage() {
  const t = await getT();
  const sorted = [...GLOSSARY].sort((left, right) =>
    left.term.localeCompare(right.term, "es"),
  );
  const groups = new Map<string, typeof sorted>();
  for (const item of sorted) {
    const letter = item.term[0]?.toUpperCase() ?? "#";
    const list = groups.get(letter) ?? [];
    list.push(item);
    groups.set(letter, list);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "Glosario de Oryon",
    hasDefinedTerm: sorted.map((item) => ({
      "@type": "DefinedTerm",
      name: item.term,
      description: item.definition,
    })),
  };

  return (
    <>
      <Nav />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("glosario")}
          </p>
          <h1 className="mt-3 font-display text-[42px] leading-none tracking-tight text-ink">
            {t("Las palabras importan")}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(
              "Definiciones cortas para hablar de riesgo, ejecución y backtesting sin humo. Si un término no está claro, el número que lo acompaña tampoco lo estará.",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {[...groups.keys()].map((letter) => (
              <a
                key={letter}
                href={`#${letter.toLowerCase()}`}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line font-mono text-[10px] text-muted transition hover:border-accent/40 hover:text-accent"
              >
                {letter}
              </a>
            ))}
          </div>
        </header>

        <div className="mt-7 flex flex-col gap-7">
          {[...groups.entries()].map(([letter, items]) => (
            <section key={letter} id={letter.toLowerCase()} className="scroll-mt-24">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.24em] text-accent">
                {letter}
              </h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {items.map((item) => (
                  <div
                    key={item.term}
                    id={slugify(item.term)}
                    className="scroll-mt-24 rounded-xl border border-line bg-surface px-4 py-3.5"
                  >
                    <dt className="text-[13px] font-medium text-ink">
                      {t(item.term)}
                    </dt>
                    <dd className="mt-1 text-[11.5px] leading-relaxed text-muted">
                      {t(item.definition)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        <p className="mt-8 text-[11px] leading-relaxed text-muted/70">
          {t("¿Quieres ver estos conceptos aplicados?")}{" "}
          <Link href="/#demo" className="text-accent hover:underline">
            {t("Prueba la demo")}
          </Link>
          {" · "}
          <Link href="/confianza" className="text-accent hover:underline">
            {t("Lee la metodología")}
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
