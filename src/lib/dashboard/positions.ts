/**
 * Datos de cuenta, posiciones y P&L del dashboard.
 *
 * Este módulo se ejecuta solo en el servidor: habla con el puente local de
 * MetaTrader 5 y nunca debe importarse desde componentes cliente.
 */

import {
  bridgeAccount,
  bridgeDeals,
  bridgeSymbol,
  type BridgeAccount,
  type BridgeDeal,
  type BridgePosition,
  type BridgeTick,
} from "@/lib/live/bridge";
import type {
  DashboardPosition,
  DashboardSnapshot,
  PnLSummary,
} from "@/lib/dashboard/types";

export type { DashboardPosition, DashboardSnapshot, PnLSummary };

const MS_PER_DAY = 86_400_000;
const MS_PER_WEEK = 604_800_000;
const MS_PER_MONTH = 2_592_000_000;

interface DashboardOptions {
  magic?: number;
  dailyLossLimitPct?: number;
}

interface SymbolInfo {
  digits: number;
  contractSize: number;
  tick: BridgeTick | null;
}

function getDayStart(date: Date = new Date()): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function getWeekStart(date: Date = new Date()): number {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getMonthStart(date: Date = new Date()): number {
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

function getDigitsFallback(symbol: string): number {
  const map: Record<string, number> = {
    EURUSD: 5,
    GBPUSD: 5,
    USDJPY: 3,
    AUDUSD: 5,
    USDCAD: 5,
    USDCHF: 5,
    NZDUSD: 5,
    EURGBP: 5,
    XAUUSD: 2,
    NAS100: 2,
    GER40: 2,
    BTCUSDT: 2,
    ETHUSDT: 2,
  };
  return map[symbol] ?? 5;
}

function getContractSizeFallback(symbol: string): number {
  const map: Record<string, number> = {
    EURUSD: 100_000,
    GBPUSD: 100_000,
    USDJPY: 100_000,
    AUDUSD: 100_000,
    USDCAD: 100_000,
    USDCHF: 100_000,
    NZDUSD: 100_000,
    EURGBP: 100_000,
    XAUUSD: 100,
    NAS100: 20,
    GER40: 25,
    BTCUSDT: 1,
    ETHUSDT: 1,
  };
  return map[symbol] ?? 100_000;
}

/** Pide la especificación y el tick actual de cada símbolo abierto. */
async function loadSymbolInfo(symbols: string[]): Promise<Map<string, SymbolInfo>> {
  const specs = new Map<string, SymbolInfo>();

  await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const result = await bridgeSymbol(symbol);
        if (result.ok) {
          specs.set(symbol, {
            digits: result.symbol.digits,
            contractSize: result.symbol.contract_size,
            tick: result.tick,
          });
        }
      } catch {
        // El símbolo puede no existir en el bróker; se usan los valores de respaldo.
      }
    }),
  );

  return specs;
}

function buildPosition(
  position: BridgePosition,
  account: BridgeAccount,
  specs: Map<string, SymbolInfo>,
): DashboardPosition {
  const isBuy = position.type === 0;
  const info = specs.get(position.symbol);
  const digits = info?.digits ?? getDigitsFallback(position.symbol);
  const contractSize = info?.contractSize ?? getContractSizeFallback(position.symbol);
  const point = Math.pow(10, -digits);
  const tick = info?.tick;

  // Para cerrar un largo se usa el bid; para cerrar un corto, el ask.
  const priceCurrent = tick
    ? isBuy
      ? tick.bid
      : tick.ask
    : position.price_open;

  const direction = isBuy ? 1 : -1;
  const pips =
    priceCurrent > 0 && position.price_open > 0
      ? (direction * (priceCurrent - position.price_open)) / point
      : 0;

  const marginUsed =
    account.leverage > 0
      ? (contractSize * position.volume * position.price_open) / account.leverage
      : 0;
  const unrealizedPnl = position.profit;
  const unrealizedPnlPct =
    marginUsed > 0 ? (unrealizedPnl / marginUsed) * 100 : 0;

  return {
    ticket: position.ticket,
    symbol: position.symbol,
    type: isBuy ? "buy" : "sell",
    volume: position.volume,
    priceOpen: position.price_open,
    priceCurrent,
    sl: position.sl,
    tp: position.tp,
    profit: position.profit,
    swap: 0,
    commission: 0,
    magic: position.magic,
    timeOpen: position.time < 1e12 ? position.time * 1000 : position.time,
    comment: position.comment,
    unrealizedPnl,
    unrealizedPnlPct,
    pips: Math.round(pips * 10) / 10,
  };
}

function emptySummary(currency = "USD", dailyLossLimitPct = 3): PnLSummary {
  return {
    balance: 0,
    equity: 0,
    margin: 0,
    marginFree: 0,
    marginLevel: 0,
    leverage: 0,
    currency,
    unrealizedPnl: 0,
    unrealizedPnlPct: 0,
    realizedToday: 0,
    realizedWeek: 0,
    realizedMonth: 0,
    dailyLossLimit: dailyLossLimitPct,
    dailyLossPct: 0,
    dailyLossHit: false,
    totalVolume: 0,
    longVolume: 0,
    shortVolume: 0,
    exposurePct: 0,
    openPositions: 0,
    openOrders: 0,
  };
}

function buildSummary(
  account: BridgeAccount,
  positions: BridgePosition[],
  deals: BridgeDeal[],
  dailyLossLimitPct: number,
): PnLSummary {
  const todayStart = getDayStart();
  const weekStart = getWeekStart();
  const monthStart = getMonthStart();
  const dealTime = (deal: BridgeDeal) =>
    deal.time < 1e12 ? deal.time * 1000 : deal.time;

  const realizedToday = deals
    .filter((deal) => deal.entry === 1 && dealTime(deal) >= todayStart)
    .reduce((sum, deal) => sum + deal.profit + deal.commission + deal.swap, 0);

  const realizedWeek = deals
    .filter((deal) => deal.entry === 1 && dealTime(deal) >= weekStart)
    .reduce((sum, deal) => sum + deal.profit + deal.commission + deal.swap, 0);

  const realizedMonth = deals
    .filter((deal) => deal.entry === 1 && dealTime(deal) >= monthStart)
    .reduce((sum, deal) => sum + deal.profit + deal.commission + deal.swap, 0);

  const unrealizedPnl = positions.reduce((sum, p) => sum + p.profit, 0);
  const dailyPnl = realizedToday + unrealizedPnl;
  const dailyLossPct =
    account.balance > 0
      ? (Math.abs(Math.min(0, dailyPnl)) / account.balance) * 100
      : 0;

  const totalVolume = positions.reduce((sum, p) => sum + p.volume, 0);
  const longVolume = positions
    .filter((p) => p.type === 0)
    .reduce((sum, p) => sum + p.volume, 0);
  const shortVolume = positions
    .filter((p) => p.type === 1)
    .reduce((sum, p) => sum + p.volume, 0);

  return {
    balance: account.balance,
    equity: account.equity,
    margin: account.margin,
    marginFree: account.margin_free,
    marginLevel: account.margin > 0 ? (account.equity / account.margin) * 100 : 0,
    leverage: account.leverage,
    currency: account.currency,
    unrealizedPnl,
    unrealizedPnlPct:
      account.balance > 0 ? (unrealizedPnl / account.balance) * 100 : 0,
    realizedToday,
    realizedWeek,
    realizedMonth,
    dailyLossLimit: dailyLossLimitPct,
    dailyLossPct,
    dailyLossHit: dailyLossPct >= dailyLossLimitPct,
    totalVolume,
    longVolume,
    shortVolume,
    exposurePct:
      account.equity > 0 ? (account.margin / account.equity) * 100 : 0,
    openPositions: positions.length,
    // El puente actual no expone una lista de órdenes pendientes.
    openOrders: 0,
  };
}

/** Obtiene posiciones y resumen en una sola pasada contra el puente. */
export async function getDashboardSnapshot({
  magic,
  dailyLossLimitPct = 3,
}: DashboardOptions = {}): Promise<DashboardSnapshot> {
  const [accountResult, dealsResult] = await Promise.all([
    bridgeAccount(),
    bridgeDeals({ limit: 5000 }),
  ]);

  if (!accountResult.ok) {
    throw new Error("No se pudo leer la cuenta de MetaTrader 5.");
  }
  if (!dealsResult.ok) {
    throw new Error("No se pudo leer el historial de operaciones.");
  }

  const account = accountResult.account;
  const positions = accountResult.positions.filter(
    (position) => magic === undefined || position.magic === magic,
  );
  const specs = await loadSymbolInfo([
    ...new Set(positions.map((position) => position.symbol)),
  ]);

  return {
    positions: positions.map((position) =>
      buildPosition(position, account, specs),
    ),
    summary: buildSummary(
      account,
      positions,
      dealsResult.deals,
      dailyLossLimitPct,
    ),
    updatedAt: Date.now(),
  };
}

/** Compatibilidad con llamadas existentes. */
export async function getDashboardPositions(
  magic?: number,
): Promise<DashboardPosition[]> {
  return (await getDashboardSnapshot({ magic })).positions;
}

/** Compatibilidad con llamadas existentes. */
export async function getPnLSummary(
  dailyLossLimitPct = 3,
): Promise<PnLSummary> {
  return (await getDashboardSnapshot({ dailyLossLimitPct })).summary;
}

export { emptySummary, MS_PER_DAY, MS_PER_WEEK, MS_PER_MONTH };
