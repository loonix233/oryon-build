import Link from "next/link";
import { Suspense } from "react";
import { DeleteAllStrategiesButton } from "@/components/DeleteAllStrategiesButton";
import { DeleteStrategyButton } from "@/components/DeleteStrategyButton";
import { DeployDialog } from "@/components/DeployDialog";
import { ImportPresetsButton } from "@/components/ImportPresetsButton";
import { ImportStrategyButton } from "@/components/ImportStrategyButton";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { RenameBotButton } from "@/components/RenameBotButton";
import { requireUser } from "@/lib/auth/session";
import { formatDate, formatNumber, formatPct } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import {
  getStrategySummaries,
  type StrategySummary,
} from "@/lib/persistence/queries";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Estrategias") };
}

export default async function StrategiesPage() {
  const t = await getT();
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("estrategias")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Biblioteca")}
            </h1>
          </div>
          <div className="flex flex-wrap items-start gap-2 self-start sm:self-auto">
            <ImportStrategyButton />
            <Link
              href="/cartera"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Backtest de cartera")}
            </Link>
            <Link
              href="/lab"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Crear en el laboratorio")}
            </Link>
          </div>
        </header>

        <PageHelp
          title={t("Tu biblioteca de estrategias")}
          intro={t("Cada fila es una estrategia con su última versión. Nada se borra por editar: las versiones antiguas quedan para comparar y auditar.")}
          items={[
            { title: t("Versiones inmutables"), body: t("Guardar desde el laboratorio crea una versión nueva. Un backtest queda asociado a la versión exacta que lo produjo.") },
            { title: t("Comparar"), body: t("Abre dos versiones en el comparador para ver métricas lado a lado y decidir con datos, no con memoria.") },
            { title: t("Desplegar"), body: t("Desde la ficha pasas la versión a un despliegue en demo o real. El despliegue usa el JSON validado, no una copia editada a mano.") },
            { title: t("Exportar"), body: t("Puedes descargar la definición en JSON o generar el asesor MQL5 para compilarlo en MetaEditor si prefieres ejecutarlo dentro del terminal.") },
          ]}
          note={t("Borrar una estrategia elimina también sus versiones y despliegues asociados. Exporta antes si quieres conservarla.")}
        />

        <Suspense fallback={<LibrarySkeleton />}>
          <Library />
        </Suspense>
      </main>
    </>
  );
}

async function Library() {
  const t = await getT();
  const user = await requireUser();
  const strategies = await getStrategySummaries(user.id);

  if (strategies.length === 0) {
    return (
      <div className="card-shadow-sm rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
        <p className="font-display text-[26px] text-ink">
          {t("Todavía no hay estrategias guardadas")}
        </p>
        <p className="mx-auto mt-3 max-w-md text-[13px] leading-[1.8] text-muted">
          {t("Guarda una desde el laboratorio para conservar su historial de versiones y ejecuciones. También puedes empezar importando los ejemplos incluidos.")}
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ImportPresetsButton
            label={t("Importar ejemplos")}
            className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
          />
          <Link
            href="/lab"
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Ir al laboratorio")}
          </Link>
        </div>
      </div>
    );
  }

  const totalRuns = strategies.reduce(
    (sum, strategy) => sum + (strategy.latestVersion?.runCount ?? 0),
    0,
  );

  return (
    <>
      <div className="mb-4 flex justify-end">
        <DeleteAllStrategiesButton count={strategies.length} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {strategies.map((strategy) => (
          <StrategyCard key={strategy.id} strategy={strategy} />
        ))}
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          {strategies.length}{" "}
          {strategies.length === 1 ? t("estrategia") : t("estrategias")} · {totalRuns}{" "}
          {totalRuns === 1 ? t("ejecución") : t("ejecuciones")} {t("en la última versión")}
        </p>
        <ImportPresetsButton
          label={t("+ importar ejemplos que falten")}
          className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition hover:text-accent disabled:opacity-50"
        />
      </div>
    </>
  );
}

async function StrategyCard({ strategy }: { strategy: StrategySummary }) {
  const t = await getT();
  const run = strategy.latestVersion?.latestRun ?? null;

  return (
    <div className="relative">
      <article className="card-shadow-sm group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-accent/30">
      {/* Toda la tarjeta abre la ficha de versiones. */}
      <Link
        href={`/strategies/${strategy.id}`}
        aria-label={`${t("versiones")} · ${t(strategy.name)}`}
        className="absolute inset-0 z-0"
      />
      <div className="flex items-start justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-muted">
            {strategy.market} · {displaySymbol(strategy.symbol)} · {strategy.timeframe}
          </p>
          <h2 className="mt-2 font-display text-[25px] leading-tight text-ink">
            {t(strategy.name)}
          </h2>
          <p className="mt-2 line-clamp-2 text-[13px] leading-[1.75] text-muted">
            {t(strategy.description)}
          </p>
        </div>
        <span className="mt-1 shrink-0 rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("v")}{strategy.versionCount}
        </span>
      </div>

      {run ? (
        <dl className="grid grid-cols-3 gap-px border-t border-line/70 bg-line/70">
          <div className="bg-surface px-6 py-3">
            <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("retorno")}
            </dt>
            <dd
              className={`mt-1 font-mono text-[13px] ${
                run.netProfitPct >= 0 ? "text-up" : "text-down"
              }`}
            >
              {formatPct(run.netProfitPct)}
            </dd>
          </div>
          <div className="bg-surface px-6 py-3">
            <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("drawdown")}
            </dt>
            <dd className="mt-1 font-mono text-[13px] text-ink/85">
              {formatNumber(run.maxDrawdownPct)}%
            </dd>
          </div>
          <div className="bg-surface px-6 py-3">
            <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("operaciones")}
            </dt>
            <dd className="mt-1 font-mono text-[13px] text-ink/85">
              {run.totalTrades}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="border-t border-line/70 px-6 py-3 text-[11px] text-muted">
          {t("Sin ejecuciones registradas todavía.")}
        </p>
      )}

      <div className="relative z-10 mt-auto flex items-center justify-between gap-3 border-t border-line/70 px-6 py-3.5">
        <span className="font-mono text-[10px] tracking-wide text-muted">
          {run
            ? `${displaySymbol(run.symbol)} · ${run.timeframe} · ${
                run.dataSource === "real" ? run.provider : t("sintéticos")
              }`
            : `actualizada ${formatDate(strategy.updatedAt)}`}
        </span>
        <div className="flex shrink-0 items-center gap-3">
          <RenameBotButton
            kind="strategy"
            target={strategy.id}
            currentName={strategy.name}
            compact
          />
          {strategy.latestVersion && strategy.latestStrategy ? (
            <DeployDialog
              versions={[
                {
                  id: strategy.latestVersion.id,
                  version: strategy.latestVersion.version,
                },
              ]}
              defaultVersionId={strategy.latestVersion.id}
              defaultSymbol={strategy.latestStrategy.symbol}
              defaultTimeframe={strategy.latestStrategy.timeframe}
              defaultRiskPct={strategy.latestStrategy.risk.positionSizePct}
              strategyName={t(strategy.name)}
            />
          ) : null}
          <Link
            href={`/strategies/${strategy.id}`}
            className="text-[12px] text-muted transition hover:text-accent"
          >
            {t("versiones")}
          </Link>
          <Link
            href={`/lab?s=${strategy.id}`}
            className="text-[12px] text-accent transition group-hover:underline"
          >
            {t("abrir →")}
          </Link>
        </div>
      </div>
      </article>
      <DeleteStrategyButton
        strategyId={strategy.id}
        name={t(strategy.name)}
        variant="cross"
      />
    </div>
  );
}

function LibrarySkeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {[0, 1].map((index) => (
        <div
          key={index}
          className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60"
        />
      ))}
    </div>
  );
}
