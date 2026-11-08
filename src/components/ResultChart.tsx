"use client";

import { useState } from "react";
import { EquityChart } from "@/components/EquityChart";
import { PriceChart } from "@/components/PriceChart";
import type { AiChartPlan } from "@/lib/ai/chart-plan";
import type { ChartCandle, EquityPoint, Trade } from "@/lib/backtest/types";
import { useT } from "@/components/I18nProvider";

interface ResultChartProps {
  candles: ChartCandle[];
  trades: Trade[];
  equityCurve: EquityPoint[];
  benchmarkCurve?: EquityPoint[];
  initialEquity: number;
  symbol: string;
  timeframe: string;
  plan: AiChartPlan | null;
}

type ChartMode = "candles" | "equity";

const MODES: Array<{ value: ChartMode; label: string }> = [
  { value: "candles", label: "Velas" },
  { value: "equity", label: "Equity" },
];

export function ResultChart({
  candles,
  trades,
  equityCurve,
  benchmarkCurve,
  initialEquity,
  symbol,
  timeframe,
  plan,
}: ResultChartProps) {
  const t = useT();
  const [mode, setMode] = useState<ChartMode>("candles");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex overflow-hidden rounded-full border border-line bg-surface">
          {MODES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setMode(item.value)}
              aria-pressed={mode === item.value}
              className={`px-3.5 py-1.5 text-[11px] transition ${
                mode === item.value
                  ? "bg-accent text-paper"
                  : "text-muted hover:text-ink"
              }`}
            >
              {t(item.label)}
            </button>
          ))}
        </div>

        <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
          {mode === "candles"
            ? t("pasa el cursor para ver el precio")
            : t("curva de equity de la muestra")}
        </p>
      </div>

      {mode === "candles" ? (
        <PriceChart
          candles={candles}
          trades={trades}
          symbol={symbol}
          timeframe={timeframe}
          plan={plan}
        />
      ) : (
        <EquityChart
          points={equityCurve}
          initialEquity={initialEquity}
          benchmark={benchmarkCurve}
        />
      )}
    </div>
  );
}
