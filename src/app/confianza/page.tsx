import Link from "next/link";
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/confianza",
    title: t("Confianza"),
    description: t(
      "Cómo funciona el motor de Oryon, qué mide el backtest, qué costes incluye y qué límites tiene. Metodología, seguridad y estado del servicio.",
    ),
    eyebrow: "confianza",
  });
}

export default async function TrustPage() {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("confianza")}
          </p>
          <h1 className="mt-3 font-display text-[42px] leading-[1.02] tracking-tight text-ink sm:text-[54px]">
            {t("Cómo funciona, qué mide y qué no promete.")}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(
              "Oryon es una herramienta de construcción, validación y ejecución. No es un asesor financiero ni una máquina de rentabilidad. Esta página explica el motor, los costes, los límites y las decisiones que tomamos para no engañarte con un backtest bonito.",
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/estado"
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Estado del servicio")}
            </Link>
            <Link
              href="/seguridad"
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Seguridad")}
            </Link>
            <Link
              href="/docs"
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Documentación / API")}
            </Link>
            <Link
              href="/precios"
              className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-[11px] text-accent transition hover:bg-accent/15"
            >
              {t("Precios y waitlist")}
            </Link>
          </div>
        </header>

        <Section
          n="01"
          title={t("Un motor determinista, no una caja negra")}
          body={t(
            "Una estrategia es un JSON validado: indicadores, condiciones, dirección, riesgo y costes. El mismo JSON, las mismas velas y los mismos costes producen el mismo resultado. No hay números mágicos ni una puntuación oculta.",
          )}
        >
          <ul>
            <li>
              {t(
                "La entrada se evalúa al cierre de la vela y se ejecuta a ese cierre.",
              )}
            </li>
            <li>
              {t(
                "Stop y objetivo se comprueban en la vela siguiente; si hay hueco de apertura, se prioriza el stop.",
              )}
            </li>
            <li>
              {t(
                "El motor aplica spread, comisión y slippage en entrada y salida.",
              )}
            </li>
            <li>
              {t(
                "Walk-forward y análisis de sensibilidad separan la muestra para detectar sobreajuste.",
              )}
            </li>
          </ul>
        </Section>

        <Section
          n="02"
          title={t("Metodología de backtest")}
          body={t(
            "El backtest mide el pasado con supuestos explícitos. Sirve para descartar ideas malas y comparar versiones, no para predecir el futuro.",
          )}
        >
          <ul>
            <li>
              {t(
                "Curva de equity con costes y benchmark de comprar y mantener en la misma muestra.",
              )}
            </li>
            <li>
              {t(
                "Métricas separadas: retorno, drawdown, Sharpe, profit factor, win rate y expectativa.",
              )}
            </li>
            <li>
              {t(
                "PSR y DSR como vacuna contra leer un Sharpe aislado como una verdad.",
              )}
            </li>
            <li>
              {t(
                "En cartera, el sizing por correlación usa solo datos disponibles hasta cada entrada para no mirar el futuro.",
              )}
            </li>
          </ul>
        </Section>

        <Section
          n="03"
          title={t("Costes: el enemigo silencioso")}
          body={t(
            "Un backtest sin costes es propaganda. Oryon incluye spread, comisión y slippage por lado, y la página de ejecución mide lo que pasó de verdad en el bróker.",
          )}
        >
          <ul>
            <li>
              {t(
                "Los costes del backtest son estimaciones; el bróker puede cobrar más o ejecutar peor.",
              )}
            </li>
            <li>
              {t(
                "La calidad de ejecución compara el tick de referencia con el fill real y agrupa por sesión.",
              )}
            </li>
            <li>
              {t(
                "Si la curva real se separa de la simulada, aparece un aviso para revisar slippage, spread y latencia.",
              )}
            </li>
          </ul>
        </Section>

        <Section
          n="04"
          title={t("Límites que existen de verdad")}
          body={t(
            "El riesgo no se gestiona con una frase en la landing. Estos límites están implementados y se aplican en el motor y en la ejecución.",
          )}
        >
          <ul>
            <li>
              {t(
                "Límite de pérdida diaria por despliegue o piloto: cierra y deja de abrir hasta el día siguiente.",
              )}
            </li>
            <li>
              {t(
                "Máximo de posiciones simultáneas y exposición bruta en cartera.",
              )}
            </li>
            <li>
              {t(
                "Riesgo agregado en stops y penalización por correlación.",
              )}
            </li>
            <li>
              {t(
                "Parada global no destructiva: detiene bots y cierra solo posiciones con magic de Oryon.",
              )}
            </li>
            <li>
              {t(
                "Cuotas de plan para estrategias, despliegues, backtests, carteras y llamadas de IA.",
              )}
            </li>
          </ul>
        </Section>

        <Section
          n="05"
          title={t("Avisos que no escondemos")}
          body={t(
            "Si algo puede salir mal, preferimos decirlo antes de que lo descubras con dinero real.",
          )}
        >
          <ul>
            <li>
              {t(
                "El rendimiento pasado no garantiza resultados futuros. Un backtest positivo puede ser suerte o sobreajuste.",
              )}
            </li>
            <li>
              {t(
                "Los datos de mercado pueden faltar, llegar tarde o ser sintéticos si el proveedor falla; la interfaz lo avisa.",
              )}
            </li>
            <li>
              {t(
                "El bróker puede rechazar órdenes, ampliar spreads o ejecutar con deslizamiento en momentos de estrés.",
              )}
            </li>
            <li>
              {t(
                "Operar en real requiere permiso explícito. Empieza siempre en demo.",
              )}
            </li>
            <li>
              {t(
                "Oryon no custodía tu dinero ni conecta con tu cuenta sin tu configuración local.",
              )}
            </li>
          </ul>
        </Section>

        <Section
          n="06"
          title={t("Transparencia operativa")}
          body={t(
            "El estado del servicio, el changelog y la política de seguridad están publicados. Si algo se rompe, lo verás aquí.",
          )}
        >
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/estado"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Estado y changelog")}
            </Link>
            <Link
              href="/seguridad"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Política de seguridad")}
            </Link>
            <Link
              href="/docs"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("API para avanzados")}
            </Link>
          </div>
        </Section>

        <p className="mt-8 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
          {t(
            "Oryon es una herramienta de análisis y ejecución. No es asesoramiento financiero, no garantiza rentabilidad y no sustituye tu juicio.",
          )}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

function Section({
  n,
  title,
  body,
  children,
}: {
  n: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8 grid gap-4 border-b border-line/70 pb-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <p className="font-mono text-[10px] tracking-[0.3em] text-muted/60">
          {n}
        </p>
        <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
          {title}
        </h2>
      </div>
      <div className="text-[12.5px] leading-[1.85] text-muted">
        <p>{body}</p>
        <div className="mt-3 space-y-1.5 [&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.62em] [&_li]:before:h-1 [&_li]:before:w-1 [&_li]:before:rounded-full [&_li]:before:bg-accent-2/70">
          {children}
        </div>
      </div>
    </section>
  );
}
