import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t("Página no encontrada"),
    robots: { index: false, follow: false },
  };
}

export default async function NotFound() {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <section className="hero-glow card-shadow rounded-3xl border border-line bg-surface p-8 text-center sm:p-12">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            404
          </p>
          <h1 className="mt-3 font-display text-[clamp(30px,6vw,44px)] leading-[1.05] tracking-tight text-ink">
            {t("Esta página no existe")}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[13px] leading-[1.8] text-muted">
            {t(
              "El enlace puede estar mal escrito o la página se ha movido. Puedes volver por aquí:",
            )}
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link
              href="/"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Inicio")}
            </Link>
            <Link
              href="/lab"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Laboratorio")}
            </Link>
            <Link
              href="/biblioteca"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Biblioteca")}
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Dashboard")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
