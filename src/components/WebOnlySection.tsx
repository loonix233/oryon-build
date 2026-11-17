import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";

/**
 * Aviso para las secciones que solo existen en la web. La app de escritorio
 * las oculta del menú y, si alguien entra por URL, ve esta pantalla.
 */
export async function WebOnlySection({ title }: { title: string }) {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <div className="card-shadow rounded-2xl border border-line bg-surface p-8 text-center sm:p-12">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
            {t("Solo en la web")}
          </p>
          <h1 className="mt-4 font-display text-[clamp(28px,5vw,40px)] leading-tight tracking-tight text-ink">
            {title}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[13px] leading-[1.8] text-muted">
            {t(
              "El dashboard, el riesgo, el copy y el piloto se consultan en la web. La app de escritorio se queda para construir, probar y operar.",
            )}
          </p>
          <a
            href="https://oryon-six.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="mt-7 inline-flex rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Abrir la web")}
          </a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
