import type { Market, Timeframe } from "@/lib/market/types";

export type Side = "long" | "short";

export type ExitReason = "signal" | "stop" | "target" | "time" | "end";

export interface Trade {
  side: Side;
  entryIndex: number;
  exitIndex: number;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  notional: number;
  pnl: number;
  pnlPct: number;
  returnPct: number;
  bars: number;
  exitReason: ExitReason;
}

export interface EquityPoint {
  time: number;
  equity: number;
  drawdownPct: number;
}

/** Vela reducida para el gráfico: sin volumen y agregada si la muestra es grande. */
export interface ChartCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface BacktestMetrics {
  totalTrades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netProfit: number;
  netProfitPct: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  maxDrawdownPct: number;
  avgTradePct: number;
  avgWinPct: number;
  avgLossPct: number;
  expectancyPct: number;
  sharpe: number | null;
  exposurePct: number;
  totalCosts: number;
  barsInTest: number;
}

export interface BacktestResult {
  strategyName: string;
  symbol: string;
  market: Market;
  timeframe: Timeframe;
  initialEquity: number;
  finalEquity: number;
  startedAt: number;
  finishedAt: number;
  metrics: BacktestMetrics;
  trades: Trade[];
  equityCurve: EquityPoint[];
  warnings: string[];
}

export interface BacktestOptions {
  initialEquity?: number;
  /** Número máximo de operaciones devueltas en el resultado. */
  maxTradesReturned?: number;
}
