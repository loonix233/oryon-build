import Link from "next/link";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { PortfolioLab } from "@/components/PortfolioLab";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { getPortfolioCandidates } from "@/lib/persistence/queries";

// La lista de versiones y la sesión se resuelven en la petición.
export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Cartera") };
}

export default async function PortfolioPage() {
  const t = await getT();
  const user = await requireUser();
  const strategies = await getPortfolioCandidates(user.id);

  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("cartera")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Backtest de cartera")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Varias estrategias comparten el mismo capital, los mismos límites y la misma correlación. Las métricas ya no son de una estrategia aislada: son de la cartera que vas a operar.",
              )}
            </p>
          </div>
          <Link
            href="/strategies"
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {t("Ver estrategias")}
          </Link>
        </header>

        <PageHelp
          title={t("Una cartera no es la suma de backtests sueltos")}
          intro={t(
            "Si dos estrategias usan el 100% del capital a la vez, no tienes dos estrategias: tienes el doble de riesgo sobre el mismo dinero. Aquí el capital se reparte, las posiciones compiten por límites y la correlación reduce el tamaño cuando dos símbolos se mueven juntos.",
          )}
          items={[
            {
              title: t("Capital compartido"),
              body: t(
                "Cada versión recibe una parte del capital. Si una estrategia pide el 100% de su parte, el resto de la cartera sigue teniendo la suya.",
              ),
            },
            {
              title: t("Límites de verdad"),
              body: t(
                "Máximo de posiciones simultáneas, exposición bruta, riesgo agregado y pérdida diaria. Si la cartera pierde el límite diario, se cierra todo y no se abre nada hasta el día siguiente.",
              ),
            },
            {
              title: t("Correlación"),
              body: t(
                "Con retornos de los símbolos seleccionados se calcula la matriz de correlación. Si una entrada se parece demasiado a lo que ya tienes abierto, se reduce el tamaño.",
              ),
            },
            {
              title: t("Métricas de cartera"),
              body: t(
                "Curva de equity conjunta, drawdown, Sharpe, profit factor, exposición media, contribución por estrategia y comparación con un buy & hold equiponderado.",
              ),
            },
          ]}
          note={t(
            "La correlación se estima con la muestra disponible. No es una promesa: dos activos pueden correlacionarse más justo cuando el mercado se pone feo.",
          )}
        />

        {strategies.length < 2 ? (
          <div className="mt-6 rounded-xl border border-dashed border-line bg-surface px-8 py-12 text-center">
            <p className="font-display text-[24px] text-ink">
              {t("Necesitas al menos dos estrategias guardadas")}
            </p>
            <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-muted">
              {t(
                "Crea o importa dos estrategias en el laboratorio. Después vuelve aquí para combinarlas con capital compartido.",
              )}
            </p>
            <Link
              href="/lab"
              className="mt-5 inline-flex rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Ir al laboratorio")}
            </Link>
          </div>
        ) : (
          <PortfolioLab strategies={strategies} />
        )}
      </main>
    </>
  );
}
