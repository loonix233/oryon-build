import {
  evaluateGroup,
  type EvaluationContext,
} from "@/lib/backtest/evaluate";
import { buildHigherTimeframeMap } from "@/lib/backtest/higher-timeframe";
import {
  computeIndicatorMap,
  type Series,
} from "@/lib/backtest/indicators";
import { computeBenchmarkMetrics, computeMetrics } from "@/lib/backtest/metrics";
import { positionNotional } from "@/lib/backtest/sizing";
import {
  baseCostRate,
  costRateAt,
  isTradingTime,
  swapCost,
  swapRateForSide,
} from "@/lib/backtest/time";
import type {
  BacktestMetrics,
  BenchmarkMetrics,
  EquityPoint,
  ExitReason,
  Side,
  Trade,
} from "@/lib/backtest/types";
import type { Candle, Market } from "@/lib/market/types";
import {
  atrAt,
  buildExitPlan,
  manageStop,
  manageTarget,
} from "@/lib/strategy/exits";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Backtest de cartera multi-símbolo.
 *
 * A diferencia de `runBacktest`, aquí varias estrategias comparten el mismo
 * capital y compiten por los mismos límites:
 *
 * - Cada estrategia recibe una parte del capital (reparto equitativo por
 *   defecto, ajustable con `weight`).
 * - El gross exposure total no puede superar `maxGrossExposurePct`.
 * - El número de posiciones simultáneas está limitado.
 * - La pérdida diaria de la cartera cierra todo y bloquea entradas hasta el
 *   día siguiente.
 * - Si dos símbolos están muy correlacionados, la posición nueva se reduce.
 *
 * Las métricas finales se calculan sobre la curva de equity diaria de la
 * cartera, no sobre una estrategia aislada.
 */

export interface PortfolioLegInput {
  versionId: string;
  strategyId: string;
  strategyName: string;
  version: number;
  strategy: Strategy;
  candles: Candle[];
  /** Peso relativo dentro de la cartera. 1 = reparto normal. */
  weight?: number;
}

export interface PortfolioOptions {
  initialEquity?: number;
  maxConcurrentPositions?: number;
  maxGrossExposurePct?: number;
  maxDailyLossPct?: number;
  maxPortfolioRiskPct?: number;
  correlationThreshold?: number;
  correlationPenalty?: number;
  maxTradesReturned?: number;
  trials?: number;
  trialVariance?: number;
}

export interface PortfolioTrade extends Trade {
  symbol: string;
  strategyId: string;
  strategyName: string;
  versionId: string;
  version: number;
}

export interface PortfolioLegResult {
  versionId: string;
  strategyId: string;
  strategyName: string;
  version: number;
  symbol: string;
  market: Market;
  timeframe: string;
  allocationPct: number;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netProfit: number;
  netProfitPct: number;
  profitFactor: number | null;
  totalCosts: number;
  averageBars: number;
  blocked: number;
}

export interface PortfolioCorrelation {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  average: number | null;
  max: number | null;
  highPairs: Array<{ a: string; b: string; value: number }>;
}

export interface PortfolioLimits {
  maxConcurrentPositions: number;
  maxGrossExposurePct: number;
  maxDailyLossPct: number;
  maxPortfolioRiskPct: number;
  peakConcurrent: number;
  peakGrossExposurePct: number;
  averageGrossExposurePct: number;
  blockedByConcurrency: number;
  blockedByExposure: number;
  blockedByRisk: number;
  blockedByDailyLoss: number;
  scaledByExposure: number;
  scaledByRisk: number;
  scaledByCorrelation: number;
  dailyLossHits: number;
}

export interface PortfolioResult {
  initialEquity: number;
  finalEquity: number;
  startedAt: number;
  finishedAt: number;
  bars: number;
  legs: PortfolioLegResult[];
  trades: PortfolioTrade[];
  equityCurve: EquityPoint[];
  benchmarkEquityCurve: EquityPoint[];
  metrics: BacktestMetrics;
  benchmark: BenchmarkMetrics;
  correlation: PortfolioCorrelation | null;
  limits: PortfolioLimits;
  warnings: string[];
}

const DAY_MS = 86_400_000;
const DEFAULT_INITIAL_EQUITY = 10_000;
const MIN_NOTIONAL_FRACTION = 0.001;

interface OpenPosition {
  legIndex: number;
  side: Side;
  entryIndex: number;
  entryPrice: number;
  notional: number;
  entryCost: number;
  riskAmount: number;
  stopPrice: number | null;
  targetPrice: number | null;
  bestPrice: number;
  equityAtEntry: number;
  swapRatePct: number;
}

interface LegState {
  input: PortfolioLegInput;
  candles: Candle[];
  indicators: Record<string, Series>;
  evaluationContext: EvaluationContext;
  timeToIndex: Map<number, number>;
  returns: Map<number, number>;
  returnTimes: number[];
  rate: number;
  allocation: number;
  lastClose: number;
  lastIndex: number;
  position: OpenPosition | null;
  trades: number;
  wins: number;
  losses: number;
  realizedPnl: number;
  grossProfit: number;
  grossLoss: number;
  totalCosts: number;
  barsInMarket: number;
  blocked: number;
}

function costRate(strategy: Strategy): number {
  return baseCostRate(strategy);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function pearsonCorrelation(x: number[], y: number[]): number | null {
  const size = Math.min(x.length, y.length);
  if (size < 4) return null;

  const xs = x.slice(0, size);
  const ys = y.slice(0, size);
  const meanX = mean(xs);
  const meanY = mean(ys);

  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let index = 0; index < size; index += 1) {
    const dx = xs[index] - meanX;
    const dy = ys[index] - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }

  if (varianceX <= 0 || varianceY <= 0) return null;
  return covariance / Math.sqrt(varianceX * varianceY);
}

function returnsByTime(candles: Candle[]): Map<number, number> {
  const returns = new Map<number, number>();
  for (let index = 1; index < candles.length; index += 1) {
    const previous = candles[index - 1].close;
    const current = candles[index].close;
    if (previous > 0 && current > 0) {
      returns.set(candles[index].time, current / previous - 1);
    }
  }
  return returns;
}

function correlationMatrix(
  legs: PortfolioLegInput[],
): PortfolioCorrelation | null {
  const bySymbol = new Map<string, Map<number, number>>();
  for (const leg of legs) {
    if (!leg.candles.length) continue;
    if (!bySymbol.has(leg.strategy.symbol)) {
      bySymbol.set(leg.strategy.symbol, returnsByTime(leg.candles));
    }
  }

  const symbols = [...bySymbol.keys()];
  if (symbols.length < 2) return null;

  const matrix: Array<Array<number | null>> = symbols.map(() =>
    symbols.map(() => null),
  );
  const pairs: Array<{ a: string; b: string; value: number }> = [];

  for (let row = 0; row < symbols.length; row += 1) {
    matrix[row][row] = 1;
    for (let column = row + 1; column < symbols.length; column += 1) {
      const a = bySymbol.get(symbols[row])!;
      const b = bySymbol.get(symbols[column])!;
      const times = [...a.keys()]
        .filter((time) => b.has(time))
        .sort((left, right) => left - right)
        .slice(-250);
      const value = pearsonCorrelation(
        times.map((time) => a.get(time)!),
        times.map((time) => b.get(time)!),
      );
      matrix[row][column] = value;
      matrix[column][row] = value;
      if (value !== null) {
        pairs.push({ a: symbols[row], b: symbols[column], value });
      }
    }
  }

  if (pairs.length === 0) return null;

  const absolute = pairs.map((pair) => Math.abs(pair.value));
  return {
    symbols,
    matrix,
    average: mean(absolute),
    max: Math.max(...absolute),
    highPairs: [...pairs]
      .sort((left, right) => Math.abs(right.value) - Math.abs(left.value))
      .slice(0, 6),
  };
}

/**
 * Correlación con datos disponibles hasta `time`. No usa el futuro: la
 * matriz completa se calcula solo para el informe, pero el sizing usa esta
 * ventana móvil para no regalarse información.
 */
function rollingCorrelation(
  a: LegState,
  b: LegState,
  time: number,
  window = 120,
): number | null {
  const times = a.returnTimes
    .filter((stamp) => stamp <= time && b.returns.has(stamp))
    .slice(-window);
  if (times.length < 20) return null;
  return pearsonCorrelation(
    times.map((stamp) => a.returns.get(stamp)!),
    times.map((stamp) => b.returns.get(stamp)!),
  );
}

function maxPositiveCorrelationAt(
  state: LegState,
  open: OpenPosition[],
  states: LegState[],
  time: number,
): number {
  if (open.length === 0) return 0;

  let max = 0;
  for (const position of open) {
    const other = states[position.legIndex];
    if (other.input.strategy.symbol === state.input.strategy.symbol) return 1;
    const value = rollingCorrelation(state, other, time);
    if (value !== null && value > max) max = value;
  }
  return max;
}

function dailyCurve(points: EquityPoint[]): EquityPoint[] {
  const byDay = new Map<number, EquityPoint>();
  for (const point of points) {
    byDay.set(Math.floor(point.time / DAY_MS), point);
  }
  return [...byDay.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([, point]) => point);
}

function buildBenchmark(
  legs: PortfolioLegInput[],
  masterTimes: number[],
  initialEquity: number,
): { curve: EquityPoint[]; rate: number } {
  const bySymbol = new Map<
    string,
    { first: number; last: number; timeToIndex: Map<number, number>; candles: Candle[]; rate: number }
  >();

  for (const leg of legs) {
    if (!leg.candles.length || bySymbol.has(leg.strategy.symbol)) continue;
    const timeToIndex = new Map<number, number>();
    for (let index = 0; index < leg.candles.length; index += 1) {
      timeToIndex.set(leg.candles[index].time, index);
    }
    bySymbol.set(leg.strategy.symbol, {
      first: leg.candles[0].close,
      last: leg.candles[0].close,
      timeToIndex,
      candles: leg.candles,
      rate: costRate(leg.strategy),
    });
  }

  const rates = [...bySymbol.values()].map((item) => item.rate);
  const rate = rates.length > 0 ? mean(rates) : 0;
  if (bySymbol.size === 0) {
    return { curve: [], rate };
  }

  const invested = initialEquity * (1 - rate);
  const curve: EquityPoint[] = [];
  let peak = invested;

  for (const time of masterTimes) {
    for (const item of bySymbol.values()) {
      const index = item.timeToIndex.get(time);
      if (index !== undefined) item.last = item.candles[index].close;
    }

    const ratios = [...bySymbol.values()].map((item) =>
      item.first > 0 ? item.last / item.first : 1,
    );
    const equity = invested * mean(ratios);
    peak = Math.max(peak, equity);
    curve.push({
      time,
      equity,
      drawdownPct: peak > 0 ? ((peak - equity) / peak) * 100 : 0,
    });
  }

  const last = curve[curve.length - 1];
  if (last) {
    last.equity *= 1 - rate;
    last.drawdownPct = peak > 0 ? ((peak - last.equity) / peak) * 100 : 0;
  }

  return { curve, rate };
}

export function runPortfolioBacktest(
  legs: PortfolioLegInput[],
  options: PortfolioOptions = {},
): PortfolioResult {
  const initialEquity = options.initialEquity ?? DEFAULT_INITIAL_EQUITY;
  const maxConcurrentPositions = Math.max(
    1,
    Math.trunc(options.maxConcurrentPositions ?? 6),
  );
  const maxGrossExposurePct = Math.max(
    1,
    options.maxGrossExposurePct ?? 100,
  );
  const maxDailyLossPct = Math.max(0, options.maxDailyLossPct ?? 5);
  const maxPortfolioRiskPct = Math.max(0.1, options.maxPortfolioRiskPct ?? 10);
  const correlationThreshold = Math.min(
    0.99,
    Math.max(0, options.correlationThreshold ?? 0.7),
  );
  const correlationPenalty = Math.min(
    1,
    Math.max(0, options.correlationPenalty ?? 0.5),
  );
  const maxTradesReturned = options.maxTradesReturned ?? 500;
  const minNotional = initialEquity * MIN_NOTIONAL_FRACTION;
  const warnings: string[] = [];

  if (legs.length < 2) {
    warnings.push(
      "Una cartera necesita al menos dos estrategias para diversificar. Con una sola, las métricas no son de cartera.",
    );
  }

  const totalWeight = legs.reduce(
    (sum, leg) => sum + Math.max(0.1, leg.weight ?? 1),
    0,
  );

  const states: LegState[] = legs.map((leg) => {
    const timeToIndex = new Map<number, number>();
    for (let index = 0; index < leg.candles.length; index += 1) {
      timeToIndex.set(leg.candles[index].time, index);
    }
    if (leg.candles.length < 30) {
      warnings.push(
        `${leg.strategy.symbol}: solo ${leg.candles.length} velas; el resultado será poco fiable.`,
      );
    }
    const returns = returnsByTime(leg.candles);
    return {
      input: leg,
      candles: leg.candles,
      indicators: computeIndicatorMap(leg.candles, leg.strategy.indicators),
      evaluationContext: {
        baseTimeframe: leg.strategy.timeframe,
        higherTimeframes: buildHigherTimeframeMap(leg.strategy, leg.candles),
      },
      timeToIndex,
      returns,
      returnTimes: [...returns.keys()],
      rate: costRate(leg.strategy),
      allocation: Math.max(0.1, leg.weight ?? 1) / totalWeight,
      lastClose: leg.candles[0]?.close ?? 0,
      lastIndex: -1,
      position: null,
      trades: 0,
      wins: 0,
      losses: 0,
      realizedPnl: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalCosts: 0,
      barsInMarket: 0,
      blocked: 0,
    };
  });

  const correlation = correlationMatrix(legs);

  const masterTimes = [
    ...new Set(legs.flatMap((leg) => leg.candles.map((candle) => candle.time))),
  ].sort((left, right) => left - right);

  if (masterTimes.length === 0) {
    throw new Error("La cartera no tiene velas para ejecutar.");
  }

  const open: OpenPosition[] = [];
  const portfolioTrades: PortfolioTrade[] = [];
  const equityCurve: EquityPoint[] = [];
  const limits: PortfolioLimits = {
    maxConcurrentPositions,
    maxGrossExposurePct,
    maxDailyLossPct,
    maxPortfolioRiskPct,
    peakConcurrent: 0,
    peakGrossExposurePct: 0,
    averageGrossExposurePct: 0,
    blockedByConcurrency: 0,
    blockedByExposure: 0,
    blockedByRisk: 0,
    blockedByDailyLoss: 0,
    scaledByExposure: 0,
    scaledByRisk: 0,
    scaledByCorrelation: 0,
    dailyLossHits: 0,
  };

  let realizedEquity = initialEquity;
  let grossNotional = 0;
  let peakEquity = initialEquity;
  let lastMarkedEquity = initialEquity;
  let dayStartEquity = initialEquity;
  let currentDay = -1;
  let tradingHaltedForDay = false;
  let exposureSum = 0;
  let exposureSamples = 0;

  const closePosition = (
    state: LegState,
    price: number,
    index: number,
    reason: ExitReason,
  ): void => {
    const position = state.position;
    if (!position) return;
    const candle = state.candles[index];
    const exitTime = candle?.time ?? position.entryIndex;

    const grossPnl =
      position.side === "long"
        ? position.notional * (price / position.entryPrice - 1)
        : position.notional * (1 - price / position.entryPrice);
    const exitCost =
      position.notional * costRateAt(state.input.strategy, exitTime);
    const funding = swapCost(
      position.notional,
      state.candles[position.entryIndex].time,
      exitTime,
      position.swapRatePct,
    );
    const netPnl = grossPnl - exitCost - funding;

    realizedEquity += netPnl;
    grossNotional = Math.max(0, grossNotional - position.notional);

    const pnl = netPnl - position.entryCost;
    const strategy = state.input.strategy;
    const trade: PortfolioTrade = {
      side: position.side,
      entryIndex: position.entryIndex,
      exitIndex: index,
      entryTime: state.candles[position.entryIndex].time,
      exitTime,
      entryPrice: position.entryPrice,
      exitPrice: price,
      notional: position.notional,
      pnl,
      pnlPct:
        position.notional > 0 ? (pnl / position.notional) * 100 : 0,
      returnPct:
        position.equityAtEntry > 0 ? (pnl / position.equityAtEntry) * 100 : 0,
      bars: Math.max(0, index - position.entryIndex),
      exitReason: reason,
      symbol: strategy.symbol,
      strategyId: state.input.strategyId,
      strategyName: state.input.strategyName,
      versionId: state.input.versionId,
      version: state.input.version,
    };

    portfolioTrades.push(trade);
    state.trades += 1;
    state.realizedPnl += pnl;
    state.barsInMarket += trade.bars;
    state.totalCosts += exitCost + funding;
    if (pnl > 0) {
      state.wins += 1;
      state.grossProfit += pnl;
    } else {
      state.losses += 1;
      state.grossLoss += Math.abs(pnl);
    }

    state.position = null;
    const openIndex = open.indexOf(position);
    if (openIndex >= 0) open.splice(openIndex, 1);
  };

  const processLeg = (legIndex: number, index: number, candle: Candle): void => {
    const state = states[legIndex];
    const strategy = state.input.strategy;
    let position = state.position;

    if (position) {
      const gapStop =
        position.stopPrice !== null &&
        ((position.side === "long" && candle.open <= position.stopPrice) ||
          (position.side === "short" && candle.open >= position.stopPrice));
      if (gapStop && position.stopPrice !== null) {
        closePosition(state, candle.open, index, "stop");
        position = null;
      }
    }

    if (position) {
      const hitStop =
        position.stopPrice !== null &&
        (position.side === "long"
          ? candle.low <= position.stopPrice
          : candle.high >= position.stopPrice);

      if (hitStop && position.stopPrice !== null) {
        closePosition(state, position.stopPrice, index, "stop");
        position = null;
      } else {
        const hitTarget =
          position.targetPrice !== null &&
          (position.side === "long"
            ? candle.high >= position.targetPrice
            : candle.low <= position.targetPrice);
        if (hitTarget && position.targetPrice !== null) {
          closePosition(state, position.targetPrice, index, "target");
          position = null;
        }
      }
    }

    if (position) {
      const exitGroup =
        position.side === "long" ? strategy.exit.long : strategy.exit.short;
      const signalExit =
        exitGroup !== null &&
        evaluateGroup(
          exitGroup,
          state.candles,
          state.indicators,
          index,
          state.evaluationContext,
        );
      const timeExit =
        strategy.risk.maxBarsInTrade !== null &&
        index - position.entryIndex >= strategy.risk.maxBarsInTrade;

      if (signalExit) {
        closePosition(state, candle.close, index, "signal");
        position = null;
      } else if (timeExit) {
        closePosition(state, candle.close, index, "time");
        position = null;
      }
    }

    if (position && strategy.reverseOnOpposite) {
      const oppositeAllowed =
        position.side === "long"
          ? strategy.direction !== "long"
          : strategy.direction !== "short";
      const oppositeGroup =
        position.side === "long" ? strategy.entry.short : strategy.entry.long;

      if (
        oppositeAllowed &&
        oppositeGroup !== null &&
        evaluateGroup(
          oppositeGroup,
          state.candles,
          state.indicators,
          index,
          state.evaluationContext,
        )
      ) {
        closePosition(state, candle.close, index, "signal");
        position = null;
      }
    }

    if (position) {
      position.bestPrice =
        position.side === "long"
          ? Math.max(position.bestPrice, candle.close)
          : Math.min(position.bestPrice, candle.close);

      const needsAtr = strategy.risk.trailingMode === "atr";
      const atr = needsAtr
        ? atrAt(state.candles, index, strategy.risk.trailingAtrPeriod)
        : null;

      position.stopPrice = manageStop({
        risk: strategy.risk,
        side: position.side,
        entry: position.entryPrice,
        bestPrice: position.bestPrice,
        stopPrice: position.stopPrice,
        atr,
      });

      const needsTpAtr = strategy.risk.trailingTakeProfitMode === "atr";
      const tpAtr = needsTpAtr
        ? atrAt(state.candles, index, strategy.risk.trailingTakeProfitAtrPeriod)
        : null;
      const nextTarget = manageTarget({
        risk: strategy.risk,
        side: position.side,
        entry: position.entryPrice,
        bestPrice: position.bestPrice,
        targetPrice: position.targetPrice,
        atr: tpAtr,
      });
      if (nextTarget !== null) position.targetPrice = nextTarget;
    }

    if (state.position) return;

    const canLong = strategy.direction !== "short";
    const canShort = strategy.direction !== "long";
    const canTradeTime = isTradingTime(strategy.timeFilter, candle.time);
    const longSignal =
      canLong &&
      canTradeTime &&
      strategy.entry.long !== null &&
      evaluateGroup(
        strategy.entry.long,
        state.candles,
        state.indicators,
        index,
        state.evaluationContext,
      );
    const shortSignal =
      canShort &&
      canTradeTime &&
      strategy.entry.short !== null &&
      evaluateGroup(
        strategy.entry.short,
        state.candles,
        state.indicators,
        index,
        state.evaluationContext,
      );
    const side: Side | null = longSignal
      ? "long"
      : shortSignal
        ? "short"
        : null;
    if (!side) return;

    if (tradingHaltedForDay) {
      limits.blockedByDailyLoss += 1;
      state.blocked += 1;
      return;
    }
    if (open.length >= maxConcurrentPositions) {
      limits.blockedByConcurrency += 1;
      state.blocked += 1;
      return;
    }

    const plan = buildExitPlan({
      risk: strategy.risk,
      side,
      entry: candle.close,
      candles: state.candles,
      index,
    });

    const sizingEquity = realizedEquity;
    if (sizingEquity <= 0) {
      limits.blockedByRisk += 1;
      state.blocked += 1;
      return;
    }

    const size = positionNotional({
      equity: sizingEquity,
      risk: strategy.risk,
      entry: candle.close,
      stopPrice: plan.stopPrice,
    });
    const baseNotional = size.notional * state.allocation;
    if (baseNotional < minNotional) {
      limits.blockedByExposure += 1;
      state.blocked += 1;
      return;
    }

    const maxCorrelation = maxPositiveCorrelationAt(
      state,
      open,
      states,
      candle.time,
    );
    let correlationScale = 1;
    if (maxCorrelation > correlationThreshold) {
      const span = Math.max(0.0001, 1 - correlationThreshold);
      correlationScale = Math.max(
        0.25,
        1 - correlationPenalty * ((maxCorrelation - correlationThreshold) / span),
      );
    }

    let notional = baseNotional * correlationScale;
    if (correlationScale < 0.999) limits.scaledByCorrelation += 1;

    const maxGross = (sizingEquity * maxGrossExposurePct) / 100;
    const available = maxGross - grossNotional;
    if (available <= 0) {
      limits.blockedByExposure += 1;
      state.blocked += 1;
      return;
    }
    if (notional > available) {
      notional = available;
      limits.scaledByExposure += 1;
    }

    const stopDistance =
      plan.stopPrice !== null && plan.stopPrice > 0
        ? Math.abs(candle.close - plan.stopPrice) / candle.close
        : 0.02;
    const currentRisk = open.reduce(
      (sum, position) => sum + position.riskAmount,
      0,
    );
    const allowedRisk = (sizingEquity * maxPortfolioRiskPct) / 100;
    const remainingRisk = allowedRisk - currentRisk;
    if (remainingRisk <= 0) {
      limits.blockedByRisk += 1;
      state.blocked += 1;
      return;
    }
    const candidateRisk = notional * stopDistance;
    if (candidateRisk > remainingRisk) {
      notional *= remainingRisk / candidateRisk;
      limits.scaledByRisk += 1;
    }

    if (notional < minNotional) {
      limits.blockedByRisk += 1;
      state.blocked += 1;
      return;
    }

    const entryCost =
      notional * costRateAt(strategy, candle.time);
    const riskAmount = notional * stopDistance;
    realizedEquity -= entryCost;
    grossNotional += notional;
    state.totalCosts += entryCost;

    const nextPosition: OpenPosition = {
      legIndex,
      side,
      entryIndex: index,
      entryPrice: candle.close,
      notional,
      entryCost,
      riskAmount,
      stopPrice: plan.stopPrice,
      targetPrice: plan.targetPrice,
      bestPrice: candle.close,
      equityAtEntry: sizingEquity,
      swapRatePct: swapRateForSide(strategy.costs, side),
    };
    state.position = nextPosition;
    open.push(nextPosition);
  };

  for (const time of masterTimes) {
    const day = Math.floor(time / DAY_MS);
    if (day !== currentDay) {
      currentDay = day;
      dayStartEquity = lastMarkedEquity;
      tradingHaltedForDay = false;
    }

    // 1. Actualiza el último precio de cada símbolo en este instante.
    for (const state of states) {
      const index = state.timeToIndex.get(time);
      if (index === undefined) continue;
      state.lastClose = state.candles[index].close;
      state.lastIndex = index;
    }

    // 2. Pérdida diaria de la cartera: se comprueba antes de abrir nada nuevo.
    if (!tradingHaltedForDay && maxDailyLossPct > 0 && dayStartEquity > 0) {
      let openPnl = 0;
      for (const position of open) {
        const state = states[position.legIndex];
        const close = state.lastClose;
        const gross =
          position.side === "long"
            ? position.notional * (close / position.entryPrice - 1)
            : position.notional * (1 - close / position.entryPrice);
        openPnl += gross;
      }
      const marked = realizedEquity + openPnl;
      const lossPct = ((dayStartEquity - marked) / dayStartEquity) * 100;
      if (lossPct >= maxDailyLossPct) {
        for (const position of [...open]) {
          const state = states[position.legIndex];
          closePosition(state, state.lastClose, state.lastIndex, "limit");
        }
        tradingHaltedForDay = true;
        limits.dailyLossHits += 1;
      }
    }

    // 3. Cada estrategia procesa su vela de este instante.
    for (let legIndex = 0; legIndex < states.length; legIndex += 1) {
      const state = states[legIndex];
      const index = state.timeToIndex.get(time);
      if (index === undefined) continue;
      processLeg(legIndex, index, state.candles[index]);
    }

    // 4. Marca a mercado y registra la curva.
    let openPnl = 0;
    for (const position of open) {
      const state = states[position.legIndex];
      const close = state.lastClose;
      const gross =
        position.side === "long"
          ? position.notional * (close / position.entryPrice - 1)
          : position.notional * (1 - close / position.entryPrice);
      openPnl += gross;
    }

    const markedEquity = realizedEquity + openPnl;
    lastMarkedEquity = markedEquity;
    peakEquity = Math.max(peakEquity, markedEquity);
    equityCurve.push({
      time,
      equity: markedEquity,
      drawdownPct:
        peakEquity > 0 ? ((peakEquity - markedEquity) / peakEquity) * 100 : 0,
    });

    limits.peakConcurrent = Math.max(limits.peakConcurrent, open.length);
    const grossExposurePct =
      markedEquity > 0 ? (grossNotional / markedEquity) * 100 : 0;
    limits.peakGrossExposurePct = Math.max(
      limits.peakGrossExposurePct,
      grossExposurePct,
    );
    exposureSum += grossExposurePct;
    exposureSamples += 1;
  }

  // 5. Cierra lo que quede abierto al final de la muestra.
  for (const position of [...open]) {
    const state = states[position.legIndex];
    closePosition(state, state.lastClose, state.lastIndex, "end");
  }

  if (equityCurve.length > 0) {
    const last = equityCurve[equityCurve.length - 1];
    last.equity = realizedEquity;
    last.drawdownPct =
      peakEquity > 0 ? ((peakEquity - realizedEquity) / peakEquity) * 100 : 0;
  }

  limits.averageGrossExposurePct =
    exposureSamples > 0 ? exposureSum / exposureSamples : 0;

  const daily = dailyCurve(equityCurve);
  const hasForex = legs.some((leg) => leg.strategy.market === "forex");
  const metricMarket: Market = hasForex ? "forex" : "crypto";

  const metrics = computeMetrics({
    trades: portfolioTrades,
    equityCurve: daily,
    initialEquity,
    finalEquity: realizedEquity,
    timeframe: "1d",
    market: metricMarket,
    barsInTest: daily.length,
    totalCosts: states.reduce((sum, state) => sum + state.totalCosts, 0),
    trials: options.trials,
    trialVariance: options.trialVariance,
  });
  // La exposición que importa en cartera es la media temporal del gross
  // exposure, no la suma de barras de operaciones de todas las estrategias.
  metrics.exposurePct = limits.averageGrossExposurePct;

  const benchmarkCurve = buildBenchmark(legs, masterTimes, initialEquity);
  const dailyBenchmark = dailyCurve(benchmarkCurve.curve);
  const benchmarkFinal =
    dailyBenchmark[dailyBenchmark.length - 1]?.equity ?? initialEquity;
  const benchmark = computeBenchmarkMetrics({
    equityCurve: dailyBenchmark,
    initialEquity,
    finalEquity: benchmarkFinal,
    timeframe: "1d",
    market: metricMarket,
  });
  metrics.benchmark = benchmark;

  if (correlation && correlation.average !== null && correlation.average >= 0.7) {
    warnings.push(
      "La correlación media de la cartera es alta; la diversificación real será menor que el número de estrategias.",
    );
  }
  if (correlation && correlation.max !== null && correlation.max >= 0.9) {
    warnings.push(
      "Hay al menos un par de símbolos con correlación superior a 0.9. Revisa si estás duplicando la misma exposición.",
    );
  }
  if (limits.dailyLossHits > 0) {
    warnings.push(
      `El límite de pérdida diaria se activó ${limits.dailyLossHits} vez/veces. La cartera dejó de abrir operaciones esos días.`,
    );
  }

  const startTimes = legs
    .map((leg) => leg.candles[0]?.time)
    .filter((time): time is number => typeof time === "number");
  const endTimes = legs
    .map((leg) => leg.candles[leg.candles.length - 1]?.time)
    .filter((time): time is number => typeof time === "number");
  const commonStart = Math.max(...startTimes, 0);
  const commonEnd = Math.min(...endTimes, Infinity);
  if (commonEnd - commonStart < 30 * DAY_MS) {
    warnings.push(
      "Las estrategias apenas comparten fechas. La cartera se está midiendo con muy poca muestra común.",
    );
  }

  const legResults: PortfolioLegResult[] = states.map((state) => {
    const averageBars =
      state.trades > 0 ? state.barsInMarket / state.trades : 0;
    return {
      versionId: state.input.versionId,
      strategyId: state.input.strategyId,
      strategyName: state.input.strategyName,
      version: state.input.version,
      symbol: state.input.strategy.symbol,
      market: state.input.strategy.market,
      timeframe: state.input.strategy.timeframe,
      allocationPct: state.allocation * 100,
      trades: state.trades,
      wins: state.wins,
      losses: state.losses,
      winRatePct: state.trades > 0 ? (state.wins / state.trades) * 100 : 0,
      netProfit: state.realizedPnl,
      netProfitPct:
        initialEquity > 0 ? (state.realizedPnl / initialEquity) * 100 : 0,
      profitFactor:
        state.grossLoss > 0 ? state.grossProfit / state.grossLoss : null,
      totalCosts: state.totalCosts,
      averageBars,
      blocked: state.blocked,
    };
  });

  return {
    initialEquity,
    finalEquity: realizedEquity,
    startedAt: masterTimes[0],
    finishedAt: masterTimes[masterTimes.length - 1],
    bars: masterTimes.length,
    legs: legResults,
    trades: portfolioTrades.slice(-maxTradesReturned),
    equityCurve,
    benchmarkEquityCurve: benchmarkCurve.curve,
    metrics,
    benchmark,
    correlation,
    limits,
    warnings,
  };
}
