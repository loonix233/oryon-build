import { atr } from "@/lib/backtest/indicators";
import type { Candle } from "@/lib/market/types";

/**
 * Régimen de mercado simplificado y transparente.
 *
 * No pretende predecir nada: resume dos cosas que cambian el comportamiento de
 * una estrategia, la dirección dominante y la volatilidad relativa. Sirve para
 * comparar una foto con la siguiente y avisar cuando el contexto cambia.
 */

export type TrendRegime = "alcista" | "bajista" | "lateral";
export type VolatilityRegime = "baja" | "normal" | "alta";

export interface MarketRegime {
  trend: TrendRegime;
  volatility: VolatilityRegime;
  /** Clave estable para comparar entre ejecuciones. */
  key: string;
  label: string;
  /** Pendiente por vela, normalizada por el precio. */
  slopePct: number | null;
  atrPct: number | null;
  volatilityRatio: number | null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function regressionSlope(values: number[]): number | null {
  if (values.length < 3) return null;
  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / n;
  let numerator = 0;
  let denominator = 0;

  for (let index = 0; index < n; index += 1) {
    const dx = index - meanX;
    numerator += dx * (values[index] - meanY);
    denominator += dx * dx;
  }

  return denominator > 0 ? numerator / denominator : null;
}

export function classifyRegime(candles: Candle[]): MarketRegime {
  const closes = candles.map((candle) => candle.close);
  const lastClose = closes[closes.length - 1] ?? 0;
  const lookback = Math.min(100, closes.length);
  const sample = closes.slice(-lookback);
  const slope = regressionSlope(sample);
  const atrSeries = atr(candles, 14);
  const atrValues = atrSeries
    .slice(-240)
    .flatMap((value) => (value !== null && value > 0 ? [value] : []));
  const lastAtr = atrValues.at(-1) ?? null;
  const medianAtr = median(atrValues);

  const atrPct =
    lastAtr !== null && lastClose > 0 ? (lastAtr / lastClose) * 100 : null;
  const slopePct =
    slope !== null && lastClose > 0 ? (slope / lastClose) * 100 : null;
  const totalMovePct =
    slopePct !== null ? Math.abs(slopePct * lookback) : null;
  const threshold =
    atrPct !== null ? Math.max(0.15, atrPct * 0.5) : 0.15;

  let trend: TrendRegime = "lateral";
  if (totalMovePct !== null && totalMovePct >= threshold && slopePct !== null) {
    trend = slopePct > 0 ? "alcista" : "bajista";
  }

  const volatilityRatio =
    lastAtr !== null && medianAtr !== null && medianAtr > 0
      ? lastAtr / medianAtr
      : null;

  let volatility: VolatilityRegime = "normal";
  if (volatilityRatio !== null) {
    if (volatilityRatio >= 1.35) volatility = "alta";
    else if (volatilityRatio <= 0.7) volatility = "baja";
  }

  return {
    trend,
    volatility,
    key: `${trend}:${volatility}`,
    label: `${trend} · volatilidad ${volatility}`,
    slopePct,
    atrPct,
    volatilityRatio,
  };
}
