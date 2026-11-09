import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import {
  BLOG,
  COMPARISONS,
  MARKETS,
  TIMEFRAMES,
  TYPES,
} from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata() {
  const t = await getT();
  return seoMetadata({
    path: "/aprender",
    title: t("Aprender trading con datos"),
    description: t(
      "Guías por mercado, temporalidad y tipo de estrategia, glosario, comparativas y blog técnico de Oryon.",
    ),
    eyebrow: "aprender",
  });
}

function Group({
  title,
  description,
  items,
  t,
}: {
  title: string;
  description: string;
  items: Array<{ slug: string; title: string; description: string; href: string }>;
  t: (key: string) => string;
}) {
  return (
    <section className="mt-8">
      <div className="border-b border-line pb-3">
        <h2 className="font-display text-[28px] leading-tight text-ink">
          {t(title)}
        </h2>
        <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-muted">
          {t(description)}
        </p>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent/30"
          >
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {t("guía")}
            </p>
            <h3 className="mt-1.5 font-display text-[20px] leading-tight text-ink transition group-hover:text-accent">
              {t(item.title)}
            </h3>
            <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-muted">
              {t(item.description)}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function LearnPage() {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("aprender")}
          </p>
          <h1 className="mt-3 font-display text-[42px] leading-none tracking-tight text-ink">
            {t("Menos promesas, más método.")}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(
              "Guías técnicas para entender qué estás midiendo antes de arriesgar capital: por mercado, por temporalidad y por tipo de estrategia. Sin señales mágicas ni rentabilidades garantizadas.",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/glosario"
              className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Glosario")}
            </Link>
            <Link
              href="/comparativas"
              className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Comparativas")}
            </Link>
            <Link
              href="/blog"
              className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Blog técnico")}
            </Link>
          </div>
        </header>

        <Group
          title="Por mercado"
          description="Lo que cambia entre forex y cripto: sesiones, liquidez, volatilidad y costes."
          items={MARKETS.map((item) => ({
            slug: item.slug,
            title: item.title,
            description: item.description,
            href: `/mercados/${item.slug}`,
          }))}
          t={t}
        />
        <Group
          title="Por temporalidad"
          description="La misma idea cambia con la temporalidad. Elige la muestra y los costes que le corresponden."
          items={TIMEFRAMES.map((item) => ({
            slug: item.slug,
            title: item.title,
            description: item.description,
            href: `/temporalidades/${item.slug}`,
          }))}
          t={t}
        />
        <Group
          title="Por tipo de estrategia"
          description="Tendencia, reversión, ruptura, volatilidad, scalping y swing: lógica, riesgo y validación."
          items={TYPES.map((item) => ({
            slug: item.slug,
            title: item.title,
            description: item.description,
            href: `/tipos/${item.slug}`,
          }))}
          t={t}
        />
        <Group
          title="Comparativas"
          description="Qué aporta Oryon frente a una hoja de cálculo, un bot cerrado o un backtester genérico."
          items={COMPARISONS.map((item) => ({
            slug: item.slug,
            title: item.title,
            description: item.description,
            href: `/comparativas/${item.slug}`,
          }))}
          t={t}
        />
        <Group
          title="Blog técnico"
          description="Sobreajuste, costes, correlación y el salto de backtest a real."
          items={BLOG.map((item) => ({
            slug: item.slug,
            title: item.title,
            description: item.description,
            href: `/blog/${item.slug}`,
          }))}
          t={t}
        />
      </main>
      <SiteFooter />
    </>
  );
}
