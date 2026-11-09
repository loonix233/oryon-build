import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { COMPARISONS } from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata() {
  const t = await getT();
  return seoMetadata({
    path: "/comparativas",
    title: t("Comparativas de Oryon"),
    description: t(
      "Oryon frente a hojas de cálculo, bots de caja negra, trading manual y backtesters genéricos.",
    ),
    eyebrow: "comparativas",
  });
}

export default async function ComparisonsPage() {
  const t = await getT();
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("comparativas")}
          </p>
          <h1 className="mt-3 font-display text-[42px] leading-none tracking-tight text-ink">
            {t("Qué aporta Oryon (y qué no)")}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(
              "Comparaciones honestas con las alternativas habituales. Ninguna herramienta elimina el riesgo; la diferencia está en lo que puedes medir y auditar.",
            )}
          </p>
        </header>

        <div className="mt-6 grid gap-3">
          {COMPARISONS.map((item) => (
            <Link
              key={item.slug}
              href={`/comparativas/${item.slug}`}
              className="group rounded-xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/30"
            >
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                {t("comparativa")}
              </p>
              <h2 className="mt-1.5 font-display text-[24px] leading-tight text-ink transition group-hover:text-accent">
                {t(item.title)}
              </h2>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t(item.description)}
              </p>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-[11px] leading-relaxed text-muted/70">
          {t("¿Buscas algo más técnico?")}{" "}
          <Link href="/docs" className="text-accent hover:underline">
            {t("Documentación y API")}
          </Link>
          {" · "}
          <Link href="/confianza" className="text-accent hover:underline">
            {t("Metodología")}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
