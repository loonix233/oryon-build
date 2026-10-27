/**
 * Puntuación de señales de copy trading.
 *
 * La idea es no ordenar solo por crecimiento acumulado: una señal con +16 000 %
 * y un drawdown del 53 % no es mejor que otra con +500 % y un 12 %. Pesa la
 * rentabilidad reciente, la consistencia, la antigüedad, el tamaño de la
 * muestra y, sobre todo, el riesgo.
 */

export interface SignalMetrics {
  monthlyPct: number;
  growthPct: number;
  profitFactor: number;
  weeks: number;
  trades: number;
  winPct: number;
  activityPct: number;
  drawdownPct: number;
  subscribers: number;
}

/** Filtros mínimos para considerar una señal copiable. */
export const MIN_WEEKS = 12;
export const MIN_TRADES = 100;
export const MAX_DRAWDOWN = 50;
export const MIN_PROFIT_FACTOR = 1.05;

export type RiskLevel = "bajo" | "medio" | "alto" | "extremo";

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * 0-100. Rentabilidad reciente (35), ratio de beneficio (20), antigüedad (15),
 * muestra (10), acierto (10), actividad (10); el drawdown resta hasta 30 y
 * perder dinero en el último mes resta 25.
 */
export function signalScore(metrics: SignalMetrics): number {
  const monthly = 35 * clamp01(metrics.monthlyPct / 20);
  const profitFactor = 20 * clamp01((metrics.profitFactor - 1) / 1.5);
  const age = 15 * clamp01(metrics.weeks / 156);
  const sample = 10 * clamp01(metrics.trades / 1000);
  const win = 10 * clamp01(metrics.winPct / 70);
  const activity = 10 * clamp01(metrics.activityPct / 80);
  const drawdown = 30 * clamp01((metrics.drawdownPct - 5) / 45);
  const losingNow = metrics.monthlyPct <= 0 ? 25 : 0;

  const total =
    monthly +
    profitFactor +
    age +
    sample +
    win +
    activity -
    drawdown -
    losingNow;

  return round1(Math.min(100, Math.max(0, total)));
}

export function riskLevel(metrics: SignalMetrics): RiskLevel {
  if (metrics.drawdownPct >= 45 || metrics.monthlyPct >= 30) return "extremo";
  if (metrics.drawdownPct >= 30 || metrics.monthlyPct >= 15) return "alto";
  if (metrics.drawdownPct >= 15 || metrics.weeks < 26) return "medio";
  return "bajo";
}

/** Cumple los mínimos para plantearse copiarla. */
export function isCandidate(metrics: SignalMetrics): boolean {
  return (
    metrics.monthlyPct > 0 &&
    metrics.weeks >= MIN_WEEKS &&
    metrics.trades >= MIN_TRADES &&
    metrics.drawdownPct <= MAX_DRAWDOWN &&
    metrics.profitFactor >= MIN_PROFIT_FACTOR
  );
}

export function qualityLabel(score: number): string {
  if (score >= 70) return "excelente";
  if (score >= 55) return "buena";
  if (score >= 40) return "aceptable";
  if (score >= 25) return "floja";
  return "descartable";
}

/** Motivos por los que una señal no pasa el filtro, en lenguaje llano. */
export function rejectionReasons(metrics: SignalMetrics): string[] {
  const reasons: string[] = [];
  if (metrics.monthlyPct <= 0) reasons.push("pierde dinero este mes");
  if (metrics.weeks < MIN_WEEKS)
    reasons.push(`solo ${metrics.weeks} semanas de historial`);
  if (metrics.trades < MIN_TRADES)
    reasons.push(`solo ${metrics.trades} operaciones`);
  if (metrics.drawdownPct > MAX_DRAWDOWN)
    reasons.push(`drawdown del ${metrics.drawdownPct}%`);
  if (metrics.profitFactor < MIN_PROFIT_FACTOR)
    reasons.push("ratio de beneficio por debajo de 1,05");
  return reasons;
}
