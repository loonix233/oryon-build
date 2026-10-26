/**
 * Propuesta del operador IA sobre un gráfico.
 *
 * Es solo una idea revisable: no se envía ninguna orden. El servidor valida
 * aquí la forma y la coherencia de precios antes de devolverla al cliente.
 */
export type AiChartAction = "long" | "short" | "wait";

export interface AiChartPlan {
  action: AiChartAction;
  entry: number | null;
  stop: number | null;
  target: number | null;
  /** 0-100, estimación subjetiva del modelo. */
  confidence: number;
  horizon: string;
  rationale: string;
  invalidation: string;
}

function readPrice(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function readText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Devuelve null si la propuesta no es utilizable. Preferimos rechazarla a
 * dibujar líneas incoherentes (por ejemplo un stop por encima de la entrada
 * en un largo).
 */
export function parseChartPlan(value: unknown): AiChartPlan | null {
  if (!value || typeof value !== "object") return null;

  const raw = value as Record<string, unknown>;
  const action = raw.action;

  if (action !== "long" && action !== "short" && action !== "wait") {
    return null;
  }

  const confidenceRaw =
    typeof raw.confidence === "number" && Number.isFinite(raw.confidence)
      ? raw.confidence
      : 50;

  const confidence = Math.max(0, Math.min(100, Math.round(confidenceRaw)));

  const rationale = readText(raw.rationale, 700);
  const horizon = readText(raw.horizon, 140);
  const invalidation = readText(raw.invalidation, 400);

  if (action === "wait") {
    return {
      action,
      entry: null,
      stop: null,
      target: null,
      confidence,
      horizon,
      rationale,
      invalidation,
    };
  }

  const entry = readPrice(raw.entry);
  const stop = readPrice(raw.stop);
  const target = readPrice(raw.target);

  if (entry === null || stop === null || target === null) return null;
  if (action === "long" && !(stop < entry && entry < target)) return null;
  if (action === "short" && !(target < entry && entry < stop)) return null;
  if (rationale.length === 0) return null;

  return {
    action,
    entry,
    stop,
    target,
    confidence,
    horizon,
    rationale,
    invalidation,
  };
}
