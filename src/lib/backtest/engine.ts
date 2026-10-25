import type { Candle } from "@/lib/market/types";
import type {
  Comparator,
  Condition,
  ConditionGroup,
  Operand,
  Strategy,
} from "@/lib/strategy/schema";
import { computeIndicatorMap, type Series } from "@/lib/backtest/indicators";
import { computeMetrics } from "@/lib/backtest/metrics";
import type {
  BacktestOptions,
  BacktestResult,
  EquityPoint,
  ExitReason,
  Side,
  Trade,
} from "@/lib/backtest/types";

interface OpenPosition {
  side: Side;
  entryIndex: number;
  entryPrice: number;
  notional: number;
  stopPrice: number | null;
  targetPrice: number | null;
  entryCost: number;
}

const DEFAULT_INITIAL_EQUITY = 10_000;

function operandValue(
  operand: Operand,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): number | null {
  switch (operand.type) {
    case "price":
      return candles[index][operand.field];
    case "constant":
      return operand.value;
    case "indicator": {
      const series = indicators[operand.indicatorId];
      if (!series) return null;
      return series[index];
    }
  }
}

function compare(left: number, right: number, op: Comparator): boolean {
  switch (op) {
    case "gt":
      return left > right;
    case "gte":
      return left >= right;
    case "lt":
      return left < right;
    case "lte":
      return left <= right;
    default:
      return false;
  }
}

function evaluateCondition(
  condition: Condition,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): boolean {
  if (index < 1) return false;

  const left = operandValue(condition.left, candles, indicators, index);
  const right = operandValue(condition.right, candles, indicators, index);
  if (left === null || right === null) return false;

  if (condition.op === "crossAbove" || condition.op === "crossBelow") {
    const previousLeft = operandValue(
      condition.left,
      candles,
      indicators,
      index - 1,
    );
    const previousRight = operandValue(
      condition.right,
      candles,
      indicators,
      index - 1,
    );
    if (previousLeft === null || previousRight === null) return false;

    return condition.op === "crossAbove"
      ? previousLeft <= previousRight && left > right
      : previousLeft >= previousRight && left < right;
  }

  return compare(left, right, condition.op);
}

function evaluateGroup(
  group: ConditionGroup,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): boolean {
  const results = group.conditions.map((node) =>
    "mode" in node
      ? evaluateGroup(node, candles, indicators, index)
      : evaluateCondition(node, candles, indicators, index),
  );

  return group.mode === "all" ? results.every(Boolean) : results.some(Boolean);
}

function costRate(strategy: Strategy): number {
  const { spreadPct, commissionPct, slippagePct } = strategy.costs;
  return (spreadPct + commissionPct + slippagePct) / 100;
}

/**
 * Motor de backtesting determinista.
 *
 * Reglas del MVP:
 * - Las señales se evalúan con el cierre de la vela `i` y se ejecutan a ese cierre.
 * - Stop y objetivo se comprueban dentro de la vela siguiente (o de la misma si
 *   hay hueco de apertura), priorizando el stop en caso de empate.
 * - Una sola posición abierta a la vez.
 * - Los costes se aplican en entrada y en salida.
 */
export function runBacktest(
  strategy: Strategy,
  candles: Candle[],
  options: BacktestOptions = {},
): BacktestResult {
  const initialEquity = options.initialEquity ?? DEFAULT_INITIAL_EQUITY;
  const maxTradesReturned = options.maxTradesReturned ?? 500;
  const warnings: string[] = [];

  if (candles.length < 30) {
    warnings.push(
      "Hay muy pocas velas para que el resultado sea significativo.",
    );
  }

  const indicators = computeIndicatorMap(candles, strategy.indicators);
  const rate = costRate(strategy);

  let equity = initialEquity;
  let position: OpenPosition | null = null;
  let peakEquity = initialEquity;
  let totalCosts = 0;

  const trades: Trade[] = [];
  const equityCurve: EquityPoint[] = [];

  const closePosition = (
    index: number,
    price: number,
    reason: ExitReason,
  ): void => {
    if (!position) return;

    const grossPnl =
      position.side === "long"
        ? position.notional * (price / position.entryPrice - 1)
        : position.notional * (1 - price / position.entryPrice);

    const exitCost = position.notional * rate;
    const netPnl = grossPnl - exitCost;

    equity += netPnl;
    totalCosts += position.entryCost + exitCost;

    trades.push({
      side: position.side,
      entryIndex: position.entryIndex,
      exitIndex: index,
      entryTime: candles[position.entryIndex].time,
      exitTime: candles[index].time,
      entryPrice: position.entryPrice,
      exitPrice: price,
      notional: position.notional,
      pnl: netPnl - position.entryCost,
      pnlPct:
        position.notional > 0
          ? ((netPnl - position.entryCost) / position.notional) * 100
          : 0,
      returnPct: 0,
      bars: index - position.entryIndex,
      exitReason: reason,
    });

    position = null;
  };

  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i];

    if (position) {
      // 1. Hueco de apertura contra la posición.
      if (
        position.stopPrice !== null &&
        ((position.side === "long" && candle.open <= position.stopPrice) ||
          (position.side === "short" && candle.open >= position.stopPrice))
      ) {
        closePosition(i, candle.open, "stop");
      }
    }

    if (position) {
      // 2. Stop y objetivo dentro del rango de la vela.
      const hitStop =
        position.stopPrice !== null &&
        (position.side === "long"
          ? candle.low <= position.stopPrice
          : candle.high >= position.stopPrice);

      if (hitStop && position.stopPrice !== null) {
        closePosition(i, position.stopPrice, "stop");
      } else {
        const hitTarget =
          position.targetPrice !== null &&
          (position.side === "long"
            ? candle.high >= position.targetPrice
            : candle.low <= position.targetPrice);

        if (hitTarget && position.targetPrice !== null) {
          closePosition(i, position.targetPrice, "target");
        }
      }
    }

    if (position) {
      // 3. Salida por señal o por tiempo.
      const exitGroup =
        position.side === "long" ? strategy.exit.long : strategy.exit.short;

      const signalExit =
        exitGroup !== null &&
        evaluateGroup(exitGroup, candles, indicators, i);

      const timeExit =
        strategy.risk.maxBarsInTrade !== null &&
        i - position.entryIndex >= strategy.risk.maxBarsInTrade;

      if (signalExit) closePosition(i, candle.close, "signal");
      else if (timeExit) closePosition(i, candle.close, "time");
    }

    // 3b. Reversión: la señal contraria cierra la posición y, en la misma vela,
    // el bloque de entrada de abajo abre la opuesta.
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
        evaluateGroup(oppositeGroup, candles, indicators, i)
      ) {
        closePosition(i, candle.close, "signal");
      }
    }

    if (!position) {
      // 4. Entrada. Solo se evalúa si no hay posición abierta.
      const canLong = strategy.direction !== "short";
      const canShort = strategy.direction !== "long";

      const longSignal =
        canLong &&
        strategy.entry.long !== null &&
        evaluateGroup(strategy.entry.long, candles, indicators, i);

      const shortSignal =
        canShort &&
        strategy.entry.short !== null &&
        evaluateGroup(strategy.entry.short, candles, indicators, i);

      const side: Side | null = longSignal
        ? "long"
        : shortSignal
          ? "short"
          : null;

      if (side) {
        const notional = equity * (strategy.risk.positionSizePct / 100);
        const entryCost = notional * rate;
        equity -= entryCost;

        const stopLossPct = strategy.risk.stopLossPct;
        const takeProfitPct = strategy.risk.takeProfitPct;

        position = {
          side,
          entryIndex: i,
          entryPrice: candle.close,
          notional,
          entryCost,
          stopPrice:
            stopLossPct === null
              ? null
              : side === "long"
                ? candle.close * (1 - stopLossPct / 100)
                : candle.close * (1 + stopLossPct / 100),
          targetPrice:
            takeProfitPct === null
              ? null
              : side === "long"
                ? candle.close * (1 + takeProfitPct / 100)
                : candle.close * (1 - takeProfitPct / 100),
        };
      }
    }

    // 5. Marca a mercado para la curva de equity.
    let markedEquity = equity;
    if (position) {
      const unrealized =
        position.side === "long"
          ? position.notional * (candle.close / position.entryPrice - 1)
          : position.notional * (1 - candle.close / position.entryPrice);
      markedEquity += unrealized;
    }

    peakEquity = Math.max(peakEquity, markedEquity);
    equityCurve.push({
      time: candle.time,
      equity: markedEquity,
      drawdownPct:
        peakEquity > 0 ? ((peakEquity - markedEquity) / peakEquity) * 100 : 0,
    });
  }

  if (position) {
    closePosition(candles.length - 1, candles[candles.length - 1].close, "end");
    const last = equityCurve[equityCurve.length - 1];
    if (last) last.equity = equity;
  }

  // El retorno de cada operación se expresa sobre el equity en el momento de entrar.
  for (const trade of trades) {
    trade.returnPct = trade.pnlPct * (strategy.risk.positionSizePct / 100);
  }

  const metrics = computeMetrics({
    trades,
    equityCurve,
    initialEquity,
    finalEquity: equity,
    timeframe: strategy.timeframe,
    market: strategy.market,
    barsInTest: candles.length,
    totalCosts,
  });

  return {
    strategyName: strategy.name,
    symbol: strategy.symbol,
    market: strategy.market,
    timeframe: strategy.timeframe,
    initialEquity,
    finalEquity: equity,
    startedAt: candles[0]?.time ?? Date.now(),
    finishedAt: candles[candles.length - 1]?.time ?? Date.now(),
    metrics,
    trades: trades.slice(-maxTradesReturned),
    equityCurve,
    warnings,
  };
}
