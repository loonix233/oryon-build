/** Tipos compartidos entre el servidor y el cliente del dashboard. */

export interface DashboardPosition {
  ticket: number;
  symbol: string;
  type: "buy" | "sell";
  volume: number;
  priceOpen: number;
  priceCurrent: number;
  sl: number;
  tp: number;
  profit: number;
  swap: number;
  commission: number;
  magic: number;
  timeOpen: number;
  comment: string;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  pips: number;
}

export interface PnLSummary {
  balance: number;
  equity: number;
  margin: number;
  marginFree: number;
  marginLevel: number;
  leverage: number;
  currency: string;

  unrealizedPnl: number;
  unrealizedPnlPct: number;

  realizedToday: number;
  realizedWeek: number;
  realizedMonth: number;

  dailyLossLimit: number;
  dailyLossPct: number;
  dailyLossHit: boolean;

  totalVolume: number;
  longVolume: number;
  shortVolume: number;
  exposurePct: number;

  openPositions: number;
  openOrders: number;
}

export interface DashboardSnapshot {
  positions: DashboardPosition[];
  summary: PnLSummary;
  updatedAt: number;
  /** true cuando la instantánea viene de la caché local, sin red. */
  offline?: boolean;
  /** Momento en que se guardó la última instantánea online. */
  cachedAt?: number;
}
