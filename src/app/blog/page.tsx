import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { BLOG } from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata() {
  const t = await getT();
  return seoMetadata({
    path: "/blog",
    title: t("Blog técnico de Oryon"),
    description: t(
      "Artículos sobre sobreajuste, costes, correlación y el paso de backtest a ejecución real.",
    ),
    eyebrow: "blog técnico",
  });
}

export default async function BlogPage() {
  const t = await getT();
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("blog técnico")}
          </p>
          <h1 className="mt-3 font-display text-[42px] leading-none tracking-tight text-ink">
            {t("Notas de un motor, no de un gurú")}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(
              "Artículos cortos sobre decisiones concretas: qué mide el motor, qué se rompe al pasar a real y cómo evitar engañarte con una curva.",
            )}
          </p>
        </header>

        <div className="mt-6 flex flex-col gap-3">
          {BLOG.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group rounded-xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/30"
            >
              <div className="flex flex-wrap gap-3 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
                <span>{post.date}</span>
                <span>{post.readingTime}</span>
              </div>
              <h2 className="mt-1.5 font-display text-[25px] leading-tight text-ink transition group-hover:text-accent">
                {t(post.title)}
              </h2>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t(post.description)}
              </p>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-[11px] leading-relaxed text-muted/70">
          {t("También puedes empezar por las")}{" "}
          <Link href="/aprender" className="text-accent hover:underline">
            {t("guías por mercado y temporalidad")}
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
