"use client";

import type {
  MonteCarloResult,
  WalkForwardResponse,
} from "@/lib/backtest/robustness";
import { formatNumber, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

export type RobustnessState =
  | { status: "loading" }
  | {
      status: "ready";
      walkForward: WalkForwardResponse | null;
      walkForwardError?: string;
      monteCarlo: MonteCarloResult | null;
    }
  | { status: "error"; error: string };

const PERIOD = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
});

function ops(count: number): string {
  return `${count} ${count === 1 ? "op" : "ops"}`;
}

export function RobustnessPanel({ state }: { state: RobustnessState | null }) {
  const t = useT();
  if (!state) return null;

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Robustez")}
        </h3>
        <p className="font-mono text-[10px] tracking-wide text-muted/70">
          {t("walk-forward · Monte Carlo")}
        </p>
      </header>

      {state.status === "loading" && (
        <div className="grid gap-px bg-line/60 sm:grid-cols-2">
          <div className="h-64 animate-pulse bg-surface-2/50" />
          <div className="h-64 animate-pulse bg-surface-2/50" />
        </div>
      )}

      {state.status === "error" && (
        <p className="px-5 py-8 text-[12px] leading-relaxed text-muted">
          {state.error}
        </p>
      )}

      {state.status === "ready" && (
        <div className="grid gap-px bg-line/60 sm:grid-cols-2">
          <WalkForwardBlock
            data={state.walkForward}
            error={state.walkForwardError}
          />
          <MonteCarloBlock data={state.monteCarlo} />
        </div>
      )}
    </section>
  );
}

function WalkForwardBlock({
  data,
  error,
}: {
  data: WalkForwardResponse | null;
  error?: string;
}) {
  const t = useT();
  if (!data) {
    return (
      <div className="bg-surface p-5">
        <h4 className="font-display text-[17px] text-ink">{t("Walk-forward")}</h4>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          {error ?? t("No se pudo dividir la muestra en tramos.")}
        </p>
      </div>
    );
  }

  const maxAbs = Math.max(
    ...data.folds.map((fold) => Math.abs(fold.netProfitPct)),
    0.01,
  );

  return (
    <div className="bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="font-display text-[17px] text-ink">{t("Walk-forward")}</h4>
        <span className="font-mono text-[10px] text-muted/70">
          {data.usedFolds} {t("tramos ·")}{" "}
          {data.barsUsed.toLocaleString("es-ES")} {t("velas")}
        </span>
      </div>

      <ul className="mt-4 space-y-2.5">
        {data.folds.map((fold) => {
          const positive = fold.netProfitPct >= 0;
          const width = Math.max(
            (Math.abs(fold.netProfitPct) / maxAbs) * 50,
            1.5,
          );

          return (
            <li key={fold.index} className="grid grid-cols-[52px_1fr_64px] items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">
                {t("T")}{fold.index}
              </span>
              <span className="min-w-0">
                <span className="relative flex h-2 items-center overflow-hidden rounded-full bg-surface-2">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
                  <span
                    className={`absolute inset-y-0 ${
                      positive
                        ? "left-1/2 rounded-r-full bg-up/70"
                        : "right-1/2 rounded-l-full bg-down/70"
                    }`}
                    style={{ width: `${width}%` }}
                  />
                </span>
                <span className="mt-1 block truncate font-mono text-[9px] text-muted/60">
                  {PERIOD.format(fold.from)} – {PERIOD.format(fold.to)} ·{" "}
                  {ops(fold.totalTrades)}
                </span>
              </span>
              <span
                className={`text-right font-mono text-[11px] ${
                  positive ? "text-up" : "text-down"
                }`}
              >
                {formatPct(fold.netProfitPct)}
              </span>
            </li>
          );
        })}
      </ul>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line/60 pt-3 font-mono text-[10px]">
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">
            {t("tramos positivos")}
          </dt>
          <dd className="mt-0.5 text-[12px] text-ink">
            {data.profitableFolds}/{data.usedFolds}
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">
            {t("mediana")}
          </dt>
          <dd
            className={`mt-0.5 text-[12px] ${
              data.medianFoldPct >= 0 ? "text-up" : "text-down"
            }`}
          >
            {formatPct(data.medianFoldPct)}
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">
            {t("peor tramo")}
          </dt>
          <dd className="mt-0.5 text-[12px] text-down">
            {formatPct(data.worstFoldPct)}
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">
            {t("mejor tramo")}
          </dt>
          <dd className="mt-0.5 text-[12px] text-up">
            {formatPct(data.bestFoldPct)}
          </dd>
        </div>
      </dl>

      <p className="mt-3 text-[10px] leading-relaxed text-muted/60">
        {t("Cada tramo recalcula sus indicadores, así que el primero pierde el calentamiento previo.")}
      </p>
    </div>
  );
}

function MonteCarloBlock({ data }: { data: MonteCarloResult | null }) {
  const t = useT();
  if (!data) {
    return (
      <div className="bg-surface p-5">
        <h4 className="font-display text-[17px] text-ink">{t("Monte Carlo")}</h4>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          {t("Hacen falta operaciones cerradas para remuestrear la secuencia.")}
        </p>
      </div>
    );
  }

  const maxCount = Math.max(...data.histogram.map((bin) => bin.count), 1);
  const span = data.bestPct - data.worstPct || 1;
  const zeroPct = Math.min(
    100,
    Math.max(0, ((0 - data.worstPct) / span) * 100),
  );

  return (
    <div className="bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="font-display text-[17px] text-ink">{t("Monte Carlo")}</h4>
        <span className="font-mono text-[10px] text-muted/70">
          {data.simulations.toLocaleString("es-ES")} {t("remuestreos ·")}{" "}
          {ops(data.trades)}
        </span>
      </div>

      <div className="relative mt-4 h-24">
        <div className="flex h-full items-end gap-[2px]">
          {data.histogram.map((bin) => {
            const positive = (bin.from + bin.to) / 2 >= 0;
            const height = Math.max((bin.count / maxCount) * 100, 1.5);

            return (
              <span
                key={`${bin.from}-${bin.to}`}
                title={`${formatPct(bin.from)} a ${formatPct(bin.to)}: ${bin.count}`}
                className={`flex-1 rounded-t-[2px] ${
                  positive ? "bg-up/60" : "bg-down/60"
                }`}
                style={{ height: `${height}%` }}
              />
            );
          })}
        </div>
        <span
          className="absolute inset-y-0 w-px border-l border-dashed border-ink/30"
          style={{ left: `${zeroPct}%` }}
          aria-hidden
        />
      </div>

      <div className="relative mt-1 h-3 font-mono text-[9px] text-muted/60">
        <span className="absolute left-0">{formatPct(data.worstPct)}</span>
        <span
          className="absolute -translate-x-1/2"
          style={{ left: `${zeroPct}%` }}
        >
          0
        </span>
        <span className="absolute right-0">{formatPct(data.bestPct)}</span>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-line/60 pt-3 font-mono text-[10px]">
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">{t("p5")}</dt>
          <dd
            className={`mt-0.5 text-[12px] ${
              data.p5Pct >= 0 ? "text-up" : "text-down"
            }`}
          >
            {formatPct(data.p5Pct)}
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">
            {t("mediana")}
          </dt>
          <dd
            className={`mt-0.5 text-[12px] ${
              data.p50Pct >= 0 ? "text-up" : "text-down"
            }`}
          >
            {formatPct(data.p50Pct)}
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.12em] text-muted/60">{t("p95")}</dt>
          <dd
            className={`mt-0.5 text-[12px] ${
              data.p95Pct >= 0 ? "text-up" : "text-down"
            }`}
          >
            {formatPct(data.p95Pct)}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] text-muted">
        <span>
          {t("prob. positivo")}{" "}
          <span
            className={
              data.probProfitPct >= 50 ? "text-up" : "text-down"
            }
          >
            {formatNumber(data.probProfitPct, 0)}%
          </span>
        </span>
        <span>
          {t("dd mediano")}{" "}
          <span className="text-ink/80">
            {formatNumber(data.medianMaxDrawdownPct)}%
          </span>
        </span>
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-muted/60">
        {t("Remuestrea las operaciones al azar para medir cuánto depende el resultado del orden en que ocurrieron.")}
      </p>
    </div>
  );
}
