import type { Market, Timeframe } from "@/lib/market/types";

export type Side = "long" | "short";

export type ExitReason =
  | "signal"
  | "stop"
  | "target"
  | "time"
  | "end"
  | "limit";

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

/** Comprar y mantener desde la primera hasta la última vela de la muestra. */
export interface BenchmarkMetrics {
  returnPct: number;
  maxDrawdownPct: number;
  /** Sharpe anualizado, calculado igual que el de la estrategia. */
  sharpe: number | null;
  finalEquity: number;
}

export interface StatisticalMetrics {
  /** Sharpe por barra, sin anualizar (base del PSR/DSR). */
  perBarSharpe: number | null;
  /** Probabilidad 0..1 de que el Sharpe real sea > 0. */
  probabilisticSharpe: number | null;
  /** Probabilidad 0..1 tras descontar `trials` pruebas. */
  deflatedSharpe: number | null;
  trials: number;
  skewness: number | null;
  kurtosis: number | null;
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
  /** Opcionales: las ejecuciones antiguas guardadas no los tienen. */
  benchmark?: BenchmarkMetrics;
  statistics?: StatisticalMetrics;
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
  /** Curva de buy & hold alineada con `equityCurve`. */
  benchmarkEquityCurve: EquityPoint[];
  benchmark: BenchmarkMetrics;
  warnings: string[];
}

export interface BacktestOptions {
  initialEquity?: number;
  /** Número máximo de operaciones devueltas en el resultado. */
  maxTradesReturned?: number;
  /** Configuraciones probadas antes de llegar a esta (para el DSR). */
  trials?: number;
  /** Varianza de los Sharpe de esas pruebas. 1 es conservador. */
  trialVariance?: number;
  /**
   * signal = entra solo cuando se cumple la señal de la estrategia.
   * everyCandle = entra en cada vela en la dirección de la tendencia.
   */
  entryMode?: "signal" | "everyCandle";
}
