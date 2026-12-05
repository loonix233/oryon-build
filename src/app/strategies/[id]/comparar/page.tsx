import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComparePicker, type PickerRun } from "@/components/ComparePicker";
import {
  ComparisonChart,
  type ComparisonSeries,
} from "@/components/ComparisonChart";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth/session";
import { COMPARE_COLORS, MAX_COMPARISON_RUNS } from "@/lib/compare";
import { formatDateTime, formatNumber } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import {
  getRunsForComparison,
  getStrategyDetail,
  getStrategyRuns,
  type ComparisonRun,
} from "@/lib/persistence/queries";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Comparar") };
}

type SearchParams = Promise<{ r?: string | string[] }>;

export default function ComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <Suspense fallback={<CompareSkeleton />}>
          <Compare params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

const TIME = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

async function Compare({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const t = await getT();
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;

  const strategy = await getStrategyDetail(user.id, id);
  if (!strategy) notFound();

  const runs = await getStrategyRuns(user.id, id);

  if (runs.length === 0) {
    return (
      <>
        <BackLink strategyId={id} />
        <EmptyState strategyId={id} />
      </>
    );
  }

  const requested = (
    Array.isArray(query.r) ? query.r : query.r ? [query.r] : []
  ).filter((value): value is string => typeof value === "string");

  const known = new Set(runs.map((run) => run.id));
  const requestedValid = requested.filter((runId) => known.has(runId));
  const selection = (
    requestedValid.length > 0
      ? requestedValid
      : runs.slice(0, 2).map((run) => run.id)
  ).slice(0, MAX_COMPARISON_RUNS);

  const selected = (
    await getRunsForComparison(user.id, id, selection)
  ).sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  const pickerRuns: PickerRun[] = runs.map((run) => ({
    id: run.id,
    version: run.version,
    label: `v${run.version} · ${displaySymbol(run.symbol)} ${run.timeframe} · ${TIME.format(
      run.startedAt,
    )}`,
    detail: `${run.dataSource === "real" ? run.provider : "datos sintéticos"} · ${run.bars.toLocaleString(
      "es-ES",
    )} velas`,
    netProfitPct: run.netProfitPct,
    totalTrades: run.totalTrades,
  }));

  const series: ComparisonSeries[] = selected.map((run) => ({
    id: run.id,
    label: `v${run.version} · ${TIME.format(run.startedAt)}`,
    version: run.version,
    points: run.equityCurve,
  }));

  return (
    <>
      <BackLink strategyId={id} />

      <header className="mt-5 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            <span className="h-px w-6 bg-accent/40" />
            {t("comparador")}
          </p>
          <h1 className="mt-3 font-display text-[36px] leading-none tracking-tight text-ink">
            {t("Comparar ejecuciones")}
          </h1>
          <p className="mt-2 text-[13px] leading-[1.7] text-muted">
            {t(strategy.name)} · {strategy.market} · {displaySymbol(strategy.symbol)} ·{" "}
            {strategy.timeframe}
          </p>
        </div>

        <Link
          href={`/lab?s=${strategy.id}`}
          className="shrink-0 self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
        >
          {t("Abrir en el laboratorio")}
        </Link>
      </header>

      {selected.length < 2 && (
        <p className="mt-5 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[12px] leading-relaxed text-accent-2">
          {t("Solo hay una ejecución seleccionada. Marca otra para ver la comparación completa.")}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside>
          <ComparePicker
            strategyId={id}
            runs={pickerRuns}
            selected={selection}
          />
        </aside>

        <div className="flex flex-col gap-6">
          <ComparisonChart series={series} />
          <MetricsTable runs={selected} />
        </div>
      </div>
    </>
  );
}

async function BackLink({ strategyId }: { strategyId: string }) {
  const t = await getT();
  return (
    <Link
      href={`/strategies/${strategyId}`}
      className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
    >
      {t("← estrategia")}
    </Link>
  );
}

async function EmptyState({ strategyId }: { strategyId: string }) {
  const t = await getT();
  return (
    <div className="mt-8 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
      <p className="font-display text-[26px] text-ink">
        {t("Todavía no hay ejecuciones que comparar")}
      </p>
      <p className="mx-auto mt-3 max-w-md text-[13px] leading-[1.8] text-muted">
        {t("Ejecuta un backtest en el laboratorio. Cada ejecución queda ligada a su versión y aparecerá aquí para superponer curvas y métricas.")}
      </p>
      <Link
        href={`/lab?s=${strategyId}`}
        className="mt-6 inline-block rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
      >
        {t("Ejecutar un backtest")}
      </Link>
    </div>
  );
}

type MetricKind = "signedPct" | "pct" | "count" | "ratio";

interface MetricRow {
  key: string;
  label: string;
  kind: MetricKind;
  better: "higher" | "lower" | "neutral";
}

const METRIC_ROWS: MetricRow[] = [
  { key: "netProfitPct", label: "Retorno neto", kind: "signedPct", better: "higher" },
  { key: "maxDrawdownPct", label: "Drawdown máx.", kind: "pct", better: "lower" },
  { key: "totalTrades", label: "Operaciones", kind: "count", better: "neutral" },
  { key: "winRatePct", label: "Win rate", kind: "pct", better: "higher" },
  { key: "profitFactor", label: "Profit factor", kind: "ratio", better: "higher" },
  { key: "sharpe", label: "Sharpe", kind: "ratio", better: "higher" },
  { key: "expectancyPct", label: "Expectativa", kind: "signedPct", better: "higher" },
  { key: "exposurePct", label: "Exposición", kind: "pct", better: "neutral" },
  { key: "totalCosts", label: "Costes", kind: "count", better: "lower" },
];

function metricValue(run: ComparisonRun, key: string): number | null {
  const stored = run.metrics[key];
  if (typeof stored === "number" && Number.isFinite(stored)) return stored;

  switch (key) {
    case "netProfitPct":
      return run.netProfitPct;
    case "maxDrawdownPct":
      return run.maxDrawdownPct;
    case "totalTrades":
      return run.totalTrades;
    case "winRatePct":
      return run.winRatePct;
    default:
      return null;
  }
}

function formatValue(value: number | null, kind: MetricKind): string {
  if (value === null) return "—";

  switch (kind) {
    case "signedPct":
      return `${value >= 0 ? "+" : ""}${formatNumber(value)}%`;
    case "pct":
      return `${formatNumber(value)}%`;
    case "count":
      return formatNumber(value, 0);
    case "ratio":
      return formatNumber(value);
  }
}

function formatDelta(diff: number, kind: MetricKind): string {
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";

  switch (kind) {
    case "signedPct":
    case "pct":
      return `${sign}${formatNumber(Math.abs(diff))} pp`;
    case "count":
      return `${sign}${formatNumber(Math.abs(diff), 0)}`;
    case "ratio":
      return `${sign}${formatNumber(Math.abs(diff))}`;
  }
}

/** Evita mostrar «±0,00» cuando la diferencia es invisible al redondear. */
function hasVisibleDelta(diff: number, kind: MetricKind): boolean {
  const threshold = kind === "count" ? 0.5 : 0.005;
  return Math.abs(diff) >= threshold;
}

async function MetricsTable({ runs }: { runs: ComparisonRun[] }) {
  const t = await getT();
  const first = runs[0];

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Métricas")}
        </h3>
        <p className="font-mono text-[10px] tracking-wide text-muted/70">
          {t("Δ respecto a la primera columna")}
        </p>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line/70">
              <th className="px-5 py-3 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
                {t("métrica")}
              </th>
              {runs.map((run, index) => (
                <th
                  key={run.id}
                  className="min-w-[130px] px-4 py-3 align-top font-normal"
                >
                  <span className="flex items-center gap-1.5 font-mono text-[11px] text-ink">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background:
                          COMPARE_COLORS[index % COMPARE_COLORS.length],
                      }}
                    />
                    {t("v")}{run.version}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] text-muted">
                    {TIME.format(run.startedAt)}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted/70">
                    {displaySymbol(run.symbol)} · {run.timeframe}
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {METRIC_ROWS.map((row) => (
              <tr key={row.key} className="border-b border-line/50 last:border-0">
                <th className="px-5 py-2.5 text-left text-[12px] font-normal text-muted">
                  {t(row.label)}
                </th>
                {runs.map((run) => {
                  const value = metricValue(run, row.key);
                  const base = metricValue(first, row.key);
                  const diff =
                    value !== null && base !== null && run.id !== first.id
                      ? value - base
                      : null;

                  const improved =
                    diff === null || row.better === "neutral"
                      ? null
                      : row.better === "higher"
                        ? diff > 0
                        : diff < 0;

                  return (
                    <td key={run.id} className="px-4 py-2.5 align-top">
                      <span
                        className={`font-mono text-[12px] ${
                          row.key === "netProfitPct" && value !== null
                            ? value >= 0
                              ? "text-up"
                              : "text-down"
                            : "text-ink/85"
                        }`}
                      >
                        {formatValue(value, row.kind)}
                      </span>
                      {diff !== null && hasVisibleDelta(diff, row.kind) && (
                        <span
                          className={`mt-0.5 block font-mono text-[10px] ${
                            improved === null
                              ? "text-muted/70"
                              : improved
                                ? "text-up/80"
                                : "text-down/80"
                          }`}
                        >
                          {formatDelta(diff, row.kind)}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line/70 px-5 py-3 font-mono text-[10px] text-muted/70">
        {runs.map((run, index) => (
          <span key={run.id}>
            <span
              className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
              style={{
                background: COMPARE_COLORS[index % COMPARE_COLORS.length],
              }}
            />
            {t("v")}{run.version} ·{" "}
            {run.dataSource === "real" ? run.provider : t("sintéticos")} ·{" "}
            {run.bars.toLocaleString("es-ES")} {t("velas ·")}{" "}
            {formatDateTime(run.startedAt)}
          </span>
        ))}
      </footer>
    </section>
  );
}

function CompareSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="h-4 w-24 animate-pulse rounded bg-surface-2" />
      <div className="h-20 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="h-72 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-72 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
    </div>
  );
}
