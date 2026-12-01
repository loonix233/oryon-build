import { TIMEFRAME_MINUTES, type Market, type Timeframe } from "@/lib/market/types";
import {
  MARKET_UNIVERSE,
  dataSymbolFor,
  marketForBrokerSymbol,
  normalizeSymbol,
} from "@/lib/live/symbols";
import { marketClosedNow } from "@/lib/live/session";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Contexto legible de un despliegue: en qué mercado opera y cuándo evalúa.
 *
 * El motor decide con velas cerradas: para 1H, una vez por hora; para 15M,
 * cada 15 minutos. La comprobación interna es cada 30 s, pero una vela solo
 * se considera cerrada cuando su hora ya pasó.
 */
export interface DeploymentTiming {
  market: Market;
  /** Divisas, Metales, Índices, Cripto… */
  marketLabel: string;
  /** Símbolo que se usa para pedir las velas (BTCUSD → BTCUSDT). */
  dataSymbol: string;
  open: boolean;
  timeframeMinutes: number;
  /** Próxima vela cerrada, en ISO. */
  nextCandleAt: string;
  filter: {
    days: number[];
    startHourUtc: number;
    endHourUtc: number;
    sessions: string[];
  } | null;
}

export function deploymentTiming(input: {
  symbol: string;
  timeframe: string;
  strategy?: { timeFilter?: Strategy["timeFilter"] | null } | null;
  now?: Date;
}): DeploymentTiming {
  const now = input.now ?? new Date();
  const dataSymbol = dataSymbolFor(input.symbol);
  const market = marketForBrokerSymbol(input.symbol);
  const normalizedData = normalizeSymbol(dataSymbol);
  const choice = MARKET_UNIVERSE.find(
    (item) => normalizeSymbol(item.data) === normalizedData,
  );
  const marketLabel =
    choice?.group ?? (market === "crypto" ? "Cripto" : "Divisas");

  const timeframe = input.timeframe.toLowerCase() as Timeframe;
  const minutes = TIMEFRAME_MINUTES[timeframe] ?? 60;
  const step = minutes * 60_000;
  // +1 ms: si ahora cae justo en el cierre, la siguiente es la de después.
  const nextCandleAt = new Date(
    Math.ceil((now.getTime() + 1) / step) * step,
  ).toISOString();

  const rawFilter = input.strategy?.timeFilter;
  const filter =
    rawFilter?.enabled === true
      ? {
          days: rawFilter.days ?? [1, 2, 3, 4, 5],
          startHourUtc: rawFilter.startHourUtc ?? 0,
          endHourUtc: rawFilter.endHourUtc ?? 23,
          sessions: [...(rawFilter.sessions ?? [])],
        }
      : null;

  return {
    market,
    marketLabel,
    dataSymbol,
    open: !marketClosedNow(market, now),
    timeframeMinutes: minutes,
    nextCandleAt,
    filter,
  };
}
