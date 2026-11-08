"use client";

import { useMemo, useState } from "react";
import type {
  BenchmarkMetrics,
  StatisticalMetrics,
} from "@/lib/backtest/types";
import { deflatedSharpeRatio, probabilisticSharpeRatio } from "@/lib/backtest/statistics";
import { formatNumber, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

interface RigorPanelProps {
  statistics?: StatisticalMetrics;
  benchmark?: BenchmarkMetrics;
  strategyReturnPct: number;
  samples: number;
  trials: number;
  onTrialsChange: (trials: number) => void;
}

/**
 * PSR/DSR y comparación con buy & hold. El DSR se recalcula al cambiar el
 * número de pruebas sin volver a lanzar el backtest: usa los momentos de la
 * serie de retornos que ya vinieron en el resultado.
 */
export function RigorPanel({
  statistics,
  benchmark,
  strategyReturnPct,
  samples,
  trials,
  onTrialsChange,
}: RigorPanelProps) {
  const t = useT();
  const [localTrials, setLocalTrials] = useState(trials);

  const dsr = useMemo(() => {
    if (
      !statistics ||
      statistics.perBarSharpe === null ||
      statistics.skewness === null ||
      statistics.kurtosis === null
    ) {
      return statistics?.deflatedSharpe ?? null;
    }

    return deflatedSharpeRatio({
      sharpePerBar: statistics.perBarSharpe,
      samples,
      skewness: statistics.skewness,
      kurtosis: statistics.kurtosis,
      trials: localTrials,
      trialVariance: 1,
    });
  }, [statistics, samples, localTrials]);

  const psr = useMemo(() => {
    if (
      !statistics ||
      statistics.perBarSharpe === null ||
      statistics.skewness === null ||
      statistics.kurtosis === null
    ) {
      return statistics?.probabilisticSharpe ?? null;
    }

    return probabilisticSharpeRatio({
      sharpePerBar: statistics.perBarSharpe,
      samples,
      skewness: statistics.skewness,
      kurtosis: statistics.kurtosis,
    });
  }, [statistics, samples]);

  if (!statistics && !benchmark) return null;

  const difference = benchmark
    ? strategyReturnPct - benchmark.returnPct
    : null;

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Rigor estadístico")}
        </h3>
        <p className="font-mono text-[10px] tracking-wide text-muted/70">
          {t("PSR · DSR · buy & hold")}
        </p>
      </header>

      <div className="grid gap-px bg-line/60 sm:grid-cols-3">
        <div className="bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
            {t("PSR")}
          </p>
          <p className="mt-1 font-mono text-[22px] text-ink">
            {psr === null ? "—" : `${(psr * 100).toFixed(1)}%`}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {t("Probabilidad de que el Sharpe real sea positivo.")}
          </p>
        </div>

        <div className="bg-surface p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {t("DSR")}
            </p>
            <label className="flex items-center gap-1 font-mono text-[9px] text-muted/60">
              {t("pruebas")}
              <input
                type="number"
                min={1}
                max={10_000}
                value={localTrials}
                onChange={(event) => {
                  const next = Math.min(
                    10_000,
                    Math.max(1, Math.trunc(Number(event.target.value) || 1)),
                  );
                  setLocalTrials(next);
                  onTrialsChange(next);
                }}
                className="w-14 rounded border border-line bg-paper/70 px-1.5 py-0.5 text-right text-[10px] text-ink outline-none focus:border-accent/50"
                aria-label={t("Número de pruebas para deflactar el Sharpe")}
              />
            </label>
          </div>
          <p className="mt-1 font-mono text-[22px] text-ink">
            {dsr === null ? "—" : `${(dsr * 100).toFixed(1)}%`}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {t("Sharpe descontando el mejor resultado esperable por azar.")}
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
            {t("Buy & hold")}
          </p>
          <p className="mt-1 font-mono text-[22px] text-ink">
            {benchmark ? formatPct(benchmark.returnPct) : "—"}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {difference === null
              ? t("Sin referencia de comprar y mantener.")
              : `${t("Diferencia")} ${formatPct(difference)} · ${t("drawdown")} ${formatNumber(
                  benchmark?.maxDrawdownPct ?? 0,
                )}%`}
          </p>
        </div>
      </div>

      <p className="border-t border-line/60 px-5 py-3 text-[10px] leading-relaxed text-muted/60">
        {t(
          "PSR y DSR son probabilidades, no certezas. El DSR asume que las pruebas son independientes; si has optimizado sobre la misma muestra, tómalo como una cota optimista.",
        )}
      </p>
    </section>
  );
}
