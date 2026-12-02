/**
 * Take profit automático cuando la señal de Telegram no trae uno.
 *
 * Usa la distancia entrada → stop como unidad de riesgo: 1,5 significa un
 * objetivo a 1,5 veces esa distancia. Si la señal no trae stop, no se inventa
 * un nivel: sin referencia de riesgo no hay TP fiable.
 */
export interface AutoTakeProfitInput {
  side: string;
  sl: number | null;
  tp: number | null;
}

export function autoTakeProfitPrice(
  parsed: AutoTakeProfitInput,
  settings: {
    autoTakeProfitEnabled: boolean;
    autoTakeProfitRr: number;
  },
  entry: number,
): number | null {
  if (!settings.autoTakeProfitEnabled || parsed.tp != null) return null;
  if (parsed.side !== "buy" && parsed.side !== "sell") return null;
  const sl = parsed.sl ?? 0;
  if (!(entry > 0) || !(sl > 0)) return null;
  const distance = Math.abs(entry - sl);
  if (!(distance > 0)) return null;
  const rr = Math.min(20, Math.max(0.1, settings.autoTakeProfitRr));
  const price =
    parsed.side === "buy" ? entry + distance * rr : entry - distance * rr;
  return price > 0 ? price : null;
}
