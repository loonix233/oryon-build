import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";

/**
 * Aviso para las secciones que solo existen en la app de escritorio. La web
 * las oculta del menú y, si alguien entra por URL, ve esta pantalla.
 */
export async function AppOnlySection({
  title,
  path,
}: {
  title: string;
  path: string;
}) {
  const t = await getT();
  const deepLink = `oryon://${path.replace(/^\/+/, "")}`;

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <div className="card-shadow rounded-2xl border border-line bg-surface p-8 text-center sm:p-12">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
            {t("Solo en la app")}
          </p>
          <h1 className="mt-4 font-display text-[clamp(28px,5vw,40px)] leading-tight tracking-tight text-ink">
            {title}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[13px] leading-[1.8] text-muted">
            {t(
              "Esta sección solo está en la app de escritorio de Oryon. Ábrela desde aquí o descárgala. Los usuarios registrados pueden usarla con límites diarios.",
            )}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href={deepLink}
              className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Abrir Oryon")}
            </a>
            <Link
              href="/descargar"
              className="rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Descargar la app")}
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
