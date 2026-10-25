import type { Market, Timeframe } from "@/lib/market/types";
import { barsPerYear } from "@/lib/market/types";
import type {
  BacktestMetrics,
  EquityPoint,
  Trade,
} from "@/lib/backtest/types";

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const average = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return Math.sqrt(variance);
}

function perBarReturns(equityCurve: EquityPoint[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < equityCurve.length; i += 1) {
    const previous = equityCurve[i - 1].equity;
    if (previous <= 0) continue;
    returns.push(equityCurve[i].equity / previous - 1);
  }
  return returns;
}

export function computeMetrics(params: {
  trades: Trade[];
  equityCurve: EquityPoint[];
  initialEquity: number;
  finalEquity: number;
  timeframe: Timeframe;
  market: Market;
  barsInTest: number;
  totalCosts: number;
}): BacktestMetrics {
  const {
    trades,
    equityCurve,
    initialEquity,
    finalEquity,
    timeframe,
    market,
    barsInTest,
    totalCosts,
  } = params;

  const wins = trades.filter((trade) => trade.pnl > 0);
  const losses = trades.filter((trade) => trade.pnl <= 0);

  const grossProfit = wins.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.pnl, 0));

  const totalTrades = trades.length;
  const winRate = totalTrades > 0 ? wins.length / totalTrades : 0;
  const lossRate = totalTrades > 0 ? losses.length / totalTrades : 0;

  const avgWinPct = mean(wins.map((trade) => trade.returnPct));
  const avgLossPct = mean(losses.map((trade) => trade.returnPct));
  const avgTradePct = mean(trades.map((trade) => trade.returnPct));

  const maxDrawdownPct = equityCurve.reduce(
    (worst, point) => Math.max(worst, point.drawdownPct),
    0,
  );

  const returns = perBarReturns(equityCurve);
  const deviation = standardDeviation(returns);
  const sharpe =
    deviation > 0
      ? (mean(returns) / deviation) * Math.sqrt(barsPerYear(timeframe, market))
      : null;

  const barsInMarket = trades.reduce((sum, trade) => sum + trade.bars, 0);
  const exposurePct = barsInTest > 0 ? (barsInMarket / barsInTest) * 100 : 0;

  return {
    totalTrades,
    wins: wins.length,
    losses: losses.length,
    winRatePct: winRate * 100,
    netProfit: finalEquity - initialEquity,
    netProfitPct:
      initialEquity > 0 ? ((finalEquity - initialEquity) / initialEquity) * 100 : 0,
    grossProfit,
    grossLoss,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
    maxDrawdownPct,
    avgTradePct,
    avgWinPct,
    avgLossPct,
    expectancyPct: winRate * avgWinPct + lossRate * avgLossPct,
    sharpe,
    exposurePct,
    totalCosts,
    barsInTest,
  };
}
