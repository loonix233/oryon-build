/**
 * Tipos de mercado compartidos por el motor de backtesting.
 * Un `Candle` es una vela OHLCV con `time` en milisegundos UTC.
 */

export type Market = "forex" | "crypto";

export type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Instrument {
  symbol: string;
  market: Market;
  /** Precio del pip/tick usado para redondear, no crítico en el MVP. */
  tickSize: number;
  currency: string;
}

/** Minutos por vela, usado para anualizar métricas. */
export const TIMEFRAME_MINUTES: Record<Timeframe, number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "1h": 60,
  "4h": 240,
  "1d": 1440,
};

/**
 * Número aproximado de velas por año. Sirve para anualizar la volatilidad
 * en el Sharpe. Es una aproximación, no una verdad de mercado.
 */
export function barsPerYear(timeframe: Timeframe, market: Market): number {
  const minutes = TIMEFRAME_MINUTES[timeframe];
  // Forex: ~5 días x 24h. Cripto: 7 días x 24h.
  const daysPerYear = market === "crypto" ? 365 : 252;
  return (daysPerYear * 24 * 60) / minutes;
}
