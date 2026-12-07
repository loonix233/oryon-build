import type { Strategy, Session } from "@/lib/strategy/schema";
import { DEFAULT_TIME_FILTER } from "@/lib/strategy/schema";

/**
 * Reloj del mercado.
 *
 * Todo se calcula en UTC para que el backtest sea determinista y no dependa de
 * la zona horaria de quien lo ejecuta. Las sesiones son una aproximación
 * operativa, no una verdad exacta de cada bróker.
 */

export const DAY_MS = 86_400_000;

export const SESSION_LABELS: Record<Session, string> = {
  asia: "Asia",
  london: "Londres",
  overlap: "Solapamiento Londres/Nueva York",
  newYork: "Nueva York",
  offHours: "Fuera de sesión",
};

/** Sesión aproximada según la hora UTC de la vela. */
export function sessionAt(time: number): Session {
  const hour = new Date(time).getUTCHours();
  if (hour >= 12 && hour < 16) return "overlap";
  if (hour >= 7 && hour < 12) return "london";
  if (hour >= 16 && hour < 21) return "newYork";
  if (hour >= 23 || hour < 7) return "asia";
  return "offHours";
}

/** Lunes = 1 … domingo = 7, igual que ISO-8601. */
export function isoWeekday(time: number): number {
  const day = new Date(time).getUTCDay();
  return day === 0 ? 7 : day;
}

function sessionMultiplier(
  costs: Strategy["costs"],
  session: Session,
): number {
  const value = costs.spreadBySession?.[session];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 1;
}

/**
 * Coste total por lado para una vela concreta. El multiplicador de sesión solo
 * afecta al spread; comisión y slippage se pagan igual a cualquier hora.
 */
export function costRateAt(strategy: Strategy, time: number): number {
  const { spreadPct, commissionPct, slippagePct } = strategy.costs;
  const spread = spreadPct * sessionMultiplier(strategy.costs, sessionAt(time));
  return (spread + commissionPct + slippagePct) / 100;
}

/**
 * Coste de salida: comisión y slippage. El spread ya se pagó al entrar, así
 * que no se vuelve a cobrar al cerrar (antes se contaba dos veces y hundía
 * los backtests de scalping).
 */
export function exitCostRateAt(strategy: Strategy, time: number): number {
  const { commissionPct, slippagePct } = strategy.costs;
  return (commissionPct + slippagePct) / 100;
}

/** Coste de ida y vuelta sin multiplicador, útil para referencias. */
export function baseCostRate(strategy: Strategy): number {
  const { spreadPct, commissionPct, slippagePct } = strategy.costs;
  return (spreadPct + commissionPct + slippagePct) / 100;
}

/** Swap/funding en % del notional por día, según el lado de la posición. */
export function swapRateForSide(
  costs: Strategy["costs"],
  side: "long" | "short",
): number {
  const value =
    side === "long" ? costs.swapLongPctPerDay : costs.swapShortPctPerDay;
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Coste de mantenimiento entre dos instantes. Se prorratea por día para que una
 * operación intradía no pague un swap completo y una de varios días pague lo
 * que corresponde. Negativo = abono.
 */
export function swapCost(
  notional: number,
  entryTime: number,
  exitTime: number,
  pctPerDay: number,
): number {
  if (notional <= 0 || pctPerDay === 0) return 0;
  const days = Math.max(0, exitTime - entryTime) / DAY_MS;
  return notional * (pctPerDay / 100) * days;
}

/** Filtro de horario. `undefined` o desactivado = siempre se puede abrir. */
export function isTradingTime(
  filter: Strategy["timeFilter"],
  time: number,
): boolean {
  if (!filter?.enabled) return true;

  const normalized = { ...DEFAULT_TIME_FILTER, ...filter };
  const days = normalized.days ?? DEFAULT_TIME_FILTER.days;
  if (days.length > 0 && !days.includes(isoWeekday(time))) return false;

  const hour = new Date(time).getUTCHours();
  const start = normalized.startHourUtc ?? 0;
  const end = normalized.endHourUtc ?? 23;
  const inWindow =
    start <= end
      ? hour >= start && hour <= end
      : hour >= start || hour <= end;
  if (!inWindow) return false;

  const sessions = normalized.sessions ?? [];
  if (sessions.length > 0 && !sessions.includes(sessionAt(time))) return false;

  return true;
}
