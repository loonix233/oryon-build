import { explainBacktest, type BacktestExplanation } from "@/lib/backtest/explain";
import { runBacktest } from "@/lib/backtest/engine";
import type {
  BacktestMetrics,
  BenchmarkMetrics,
  EquityPoint,
  Trade,
} from "@/lib/backtest/types";
import { loadCandles } from "@/lib/market/data";
import type { Market, Timeframe } from "@/lib/market/types";
import { breakoutStrategy, emaCrossStrategy, rsiMeanReversionStrategy } from "@/lib/strategy/presets";
import { groupLabel } from "@/lib/strategy/describe";
import type { Strategy } from "@/lib/strategy/schema";

export type DemoPresetKey = "ema" | "rsi" | "breakout";

export interface DemoPreset {
  key: DemoPresetKey;
  label: string;
  tagline: string;
  strategy: Strategy;
  bars: number;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    key: "ema",
    label: "Cruce EMA 20/50",
    tagline: "Tendencia clásica: la media rápida cruza a la lenta.",
    strategy: emaCrossStrategy,
    bars: 1_500,
  },
  {
    key: "rsi",
    label: "RSI reversión",
    tagline: "Compra sobreventa y vende sobrecompra, con stop y objetivo.",
    strategy: rsiMeanReversionStrategy,
    bars: 1_500,
  },
  {
    key: "breakout",
    label: "Ruptura 20 velas",
    tagline: "Entra cuando el precio rompe el máximo o mínimo reciente.",
    strategy: breakoutStrategy,
    bars: 1_500,
  },
];

export interface DemoBacktestResult {
  key: DemoPresetKey;
  label: string;
  tagline: string;
  strategyName: string;
  description: string;
  market: Market;
  symbol: string;
  timeframe: Timeframe;
  initialEquity: number;
  finalEquity: number;
  metrics: BacktestMetrics;
  benchmark: BenchmarkMetrics;
  equityCurve: EquityPoint[];
  benchmarkEquityCurve: EquityPoint[];
  trades: Trade[];
  explanation: BacktestExplanation;
  entryLong: string;
  entryShort: string;
  source: "real" | "synthetic";
  provider: string;
  barsUsed: number;
  warnings: string[];
  ranAt: string;
  strategy: Strategy;
}

const CACHE_MS = 10 * 60_000;
const cache = new Map<string, { at: number; result: DemoBacktestResult }>();
const inFlight = new Map<string, Promise<DemoBacktestResult>>();

function downsample<T>(items: T[], maxPoints: number): T[] {
  if (items.length <= maxPoints) return items;
  const step = items.length / maxPoints;
  const out: T[] = [];
  for (let index = 0; index < maxPoints; index += 1) {
    out.push(items[Math.floor(index * step)]);
  }
  out[out.length - 1] = items[items.length - 1];
  return out;
}

export function getDemoPreset(key: string): DemoPreset | null {
  return DEMO_PRESETS.find((preset) => preset.key === key) ?? null;
}

async function computeDemo(preset: DemoPreset): Promise<DemoBacktestResult> {
  const loaded = await loadCandles(
    {
      symbol: preset.strategy.symbol,
      market: preset.strategy.market,
      timeframe: preset.strategy.timeframe,
      bars: preset.bars,
    },
    "real",
  );

  const result = runBacktest(preset.strategy, loaded.candles, {
    initialEquity: 10_000,
    maxTradesReturned: 60,
  });
  const explanation = explainBacktest(result);
  const warnings = [...loaded.warnings, ...result.warnings];
  if (loaded.source === "synthetic") {
    warnings.unshift(
      "El proveedor de datos no respondió: la demo se ha calculado con datos sintéticos. El resultado sigue siendo reproducible, pero no es mercado real.",
    );
  }

  return {
    key: preset.key,
    label: preset.label,
    tagline: preset.tagline,
    strategyName: preset.strategy.name,
    description: preset.strategy.description,
    market: preset.strategy.market,
    symbol: preset.strategy.symbol,
    timeframe: preset.strategy.timeframe,
    initialEquity: result.initialEquity,
    finalEquity: result.finalEquity,
    metrics: result.metrics,
    benchmark: result.benchmark,
    equityCurve: downsample(result.equityCurve, 320),
    benchmarkEquityCurve: downsample(result.benchmarkEquityCurve, 320),
    trades: result.trades.slice(-40),
    explanation: {
      ...explanation,
      points: explanation.points.slice(0, 4),
    },
    entryLong: groupLabel(
      preset.strategy.entry.long,
      preset.strategy.indicators,
    ),
    entryShort: groupLabel(
      preset.strategy.entry.short,
      preset.strategy.indicators,
    ),
    source: loaded.source,
    provider: loaded.provider,
    barsUsed: loaded.candles.length,
    warnings,
    ranAt: new Date().toISOString(),
    strategy: preset.strategy,
  };
}

/**
 * Ejecuta (o reutiliza durante 10 minutos) la demo de la portada. No toca la
 * cuenta del visitante ni requiere sesión.
 */
export async function runDemoBacktest(
  key: string,
): Promise<DemoBacktestResult> {
  const preset = getDemoPreset(key);
  if (!preset) throw new Error("Demo no encontrada.");

  const now = Date.now();
  const hit = cache.get(preset.key);
  if (hit && now - hit.at < CACHE_MS) return hit.result;

  const running = inFlight.get(preset.key);
  if (running) return running;

  const promise = computeDemo(preset)
    .then((result) => {
      cache.set(preset.key, { at: Date.now(), result });
      return result;
    })
    .finally(() => {
      inFlight.delete(preset.key);
    });

  inFlight.set(preset.key, promise);
  return promise;
}
