import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { StrategyLab } from "@/components/StrategyLab";
import { getSessionUser } from "@/lib/auth/session";
import { loadStrategyForLab } from "@/lib/persistence/queries";
import { METRIC_HELP } from "@/lib/ui/help";

export const metadata = {
  title: "Laboratorio",
};

type LabSearchParams = Promise<{
  s?: string | string[];
  v?: string | string[];
}>;

export default function LabPage({
  searchParams,
}: {
  searchParams: LabSearchParams;
}) {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              laboratorio
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              Constructor y backtest
            </h1>
          </div>
          <p className="max-w-sm text-[12px] leading-[1.75] text-muted">
            Editar aquí no sobrescribe nada. Con sesión, guardar crea una
            versión nueva y cada backtest queda registrado en esa versión.
          </p>
        </header>

        <PageHelp
          title="Constructor y backtest, en dos minutos"
          intro="Aquí pruebas ideas sin arriesgar dinero. Todo lo que ves se calcula con las velas reales del mercado y los costes que definas."
          items={[
            { title: "Editor visual", body: "Eliges indicadores, condiciones de entrada y salida y el riesgo. El resultado es un JSON que valida el mismo esquema que usan el motor y el exportador." },
            { title: "Backtest", body: "El motor recorre las velas una a una, aplica spread, comisión y deslizamiento, y devuelve operaciones, curva de equity y métricas. Nada se ejecuta en el bróker." },
            { title: "Versiones", body: "Guardar crea una versión nueva; editar nunca sobrescribe la anterior. Así puedes comparar dos ideas sin perder la buena." },
            { title: "Robustez", body: "Walk-forward y mapa de sensibilidad comprueban si el resultado aguanta fuera de la muestra o depende de un parámetro afinado al milímetro." },
          ]}
          note="Un backtest bonito no garantiza ganar: mide el pasado con costes estimados. Antes de operar en real, pásalo por demo."
        />

        <PageHelp
          label="Qué significa cada cifra"
          title="Cómo leer los resultados del backtest"
          intro="Cada métrica cuenta una parte de la historia. Ninguna sirve sola: mira el retorno junto al drawdown, y el número de operaciones antes de fiarte."
          items={METRIC_HELP.map((item) => ({ ...item }))}
          note="Los campos del editor tienen un «?» al lado con su explicación. Ábrelo sin salir de la página."
        />

        <Suspense fallback={<LabSkeleton />}>
          <LabLoader searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function LabLoader({ searchParams }: { searchParams: LabSearchParams }) {
  const user = await getSessionUser();
  const params = await searchParams;
  const first = (value?: string | string[]) =>
    Array.isArray(value) ? value[0] : value;

  const versionId = first(params.v);
  const strategyId = first(params.s);

  const loaded =
    user && (versionId || strategyId)
      ? await loadStrategyForLab(user.id, { versionId, strategyId })
      : null;

  return (
    <StrategyLab
      key={loaded ? loaded.saved.versionId : "draft"}
      initialStrategy={loaded?.strategy}
      initialSaved={loaded?.saved ?? null}
      authenticated={Boolean(user)}
    />
  );
}

function LabSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="h-[560px] animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="flex flex-col gap-4">
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
    </div>
  );
}
