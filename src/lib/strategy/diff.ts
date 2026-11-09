import type { Strategy } from "@/lib/strategy/schema";

export interface StrategyChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

function show(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "sí" : "no";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value || "—";
  return JSON.stringify(value);
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

const RISK_LABELS: Record<string, string> = {
  positionSizePct: "Tamaño (% del equity)",
  sizingMode: "Modo de tamaño",
  riskPerTradePct: "Riesgo por operación (%)",
  maxLeverage: "Apalancamiento máximo",
  stopLossPct: "Stop (%)",
  stopLossMode: "Patrón del stop",
  stopLossAtrPeriod: "Periodo ATR del stop",
  stopLossAtrMultiple: "Múltiplo ATR del stop",
  stopLossLookback: "Velas del swing del stop",
  stopLossBufferPct: "Margen del swing del stop",
  takeProfitPct: "Objetivo (%)",
  takeProfitMode: "Patrón del objetivo",
  takeProfitAtrPeriod: "Periodo ATR del objetivo",
  takeProfitAtrMultiple: "Múltiplo ATR del objetivo",
  takeProfitLookback: "Velas del swing del objetivo",
  takeProfitBufferPct: "Margen del swing del objetivo",
  maxBarsInTrade: "Velas máximas en operación",
  trailingMode: "Trailing stop",
  trailingPct: "Trailing (%)",
  trailingAtrPeriod: "Periodo ATR del trailing",
  trailingAtrMultiple: "Múltiplo ATR del trailing",
  trailingActivationPct: "Activación del trailing (%)",
  trailingTakeProfitMode: "Trailing del objetivo",
  trailingTakeProfitPct: "Trailing del objetivo (%)",
  trailingTakeProfitAtrPeriod: "Periodo ATR del objetivo",
  trailingTakeProfitAtrMultiple: "Múltiplo ATR del objetivo",
  trailingTakeProfitActivationPct: "Activación del trailing del objetivo (%)",
  breakevenEnabled: "Breakeven",
  breakevenTriggerPct: "Activación del breakeven (%)",
  breakevenOffsetPct: "Margen del breakeven (%)",
};

const COST_LABELS: Record<string, string> = {
  spreadPct: "Spread (%)",
  commissionPct: "Comisión (%)",
  slippagePct: "Slippage (%)",
  swapLongPctPerDay: "Swap largo (%/día)",
  swapShortPctPerDay: "Swap corto (%/día)",
};

const TIME_LABELS: Record<string, string> = {
  enabled: "Filtro horario activo",
  days: "Días permitidos",
  startHourUtc: "Hora inicio UTC",
  endHourUtc: "Hora fin UTC",
  sessions: "Sesiones permitidas",
};

export function diffStrategies(
  previous: Strategy | null,
  next: Strategy,
): StrategyChange[] {
  if (!previous) {
    return [
      {
        field: "initial",
        label: "Versión inicial",
        before: "—",
        after: next.name,
      },
    ];
  }

  const changes: StrategyChange[] = [];
  const push = (field: string, label: string, before: unknown, after: unknown) => {
    if (!same(before, after)) {
      changes.push({ field, label, before: show(before), after: show(after) });
    }
  };

  push("name", "Nombre", previous.name, next.name);
  push("description", "Descripción", previous.description, next.description);
  push("market", "Mercado", previous.market, next.market);
  push("symbol", "Símbolo", previous.symbol, next.symbol);
  push("timeframe", "Temporalidad", previous.timeframe, next.timeframe);
  push("direction", "Dirección", previous.direction, next.direction);
  push(
    "reverseOnOpposite",
    "Cerrar e invertir con señal contraria",
    previous.reverseOnOpposite,
    next.reverseOnOpposite,
  );

  for (const [key, label] of Object.entries(RISK_LABELS)) {
    push(
      `risk.${key}`,
      label,
      (previous.risk as unknown as Record<string, unknown>)[key],
      (next.risk as unknown as Record<string, unknown>)[key],
    );
  }

  for (const [key, label] of Object.entries(COST_LABELS)) {
    push(
      `costs.${key}`,
      label,
      (previous.costs as unknown as Record<string, unknown>)[key],
      (next.costs as unknown as Record<string, unknown>)[key],
    );
  }

  push(
    "costs.spreadBySession",
    "Spread por sesión",
    previous.costs.spreadBySession,
    next.costs.spreadBySession,
  );

  const previousTime = previous.timeFilter;
  const nextTime = next.timeFilter;
  if (previousTime?.enabled || nextTime?.enabled) {
    for (const [key, label] of Object.entries(TIME_LABELS)) {
      push(
        `timeFilter.${key}`,
        label,
        (previousTime as unknown as Record<string, unknown> | undefined)?.[key],
        (nextTime as unknown as Record<string, unknown> | undefined)?.[key],
      );
    }
  }

  const previousIndicators = new Map(
    previous.indicators.map((indicator) => [indicator.id, indicator]),
  );
  const nextIndicators = new Map(
    next.indicators.map((indicator) => [indicator.id, indicator]),
  );

  for (const [id, indicator] of nextIndicators) {
    if (!previousIndicators.has(id)) {
      changes.push({
        field: `indicators.${id}`,
        label: `Indicador añadido: ${id}`,
        before: "—",
        after: `${indicator.kind} ${indicator.period}`,
      });
      continue;
    }
    const before = previousIndicators.get(id);
    if (!same(before, indicator)) {
      changes.push({
        field: `indicators.${id}`,
        label: `Indicador modificado: ${id}`,
        before: before ? `${before.kind} ${before.period}` : "—",
        after: `${indicator.kind} ${indicator.period}`,
      });
    }
  }

  for (const id of previousIndicators.keys()) {
    if (!nextIndicators.has(id)) {
      changes.push({
        field: `indicators.${id}`,
        label: `Indicador eliminado: ${id}`,
        before: `${previousIndicators.get(id)?.kind ?? ""} ${previousIndicators.get(id)?.period ?? ""}`.trim(),
        after: "—",
      });
    }
  }

  push("entry", "Reglas de entrada", previous.entry, next.entry);
  push("exit", "Reglas de salida", previous.exit, next.exit);

  return changes.slice(0, 60);
}
