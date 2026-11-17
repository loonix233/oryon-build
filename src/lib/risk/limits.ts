/**
 * Límites duros de riesgo aceptados por el servidor.
 *
 * La UI puede mostrar valores más bajos, pero la API no debe aceptar un 100 %
 * por operación ni una pérdida diaria del 100 %. Estos topes se aplican tanto
 * a los despliegues manuales como a la auto-ejecución de Telegram.
 */
export const MIN_RISK_PCT = 0.01;
export const MAX_RISK_PCT = 5;
export const MAX_DAILY_LOSS_PCT = 20;

export function clampRiskPct(value: number): number {
  return Math.min(MAX_RISK_PCT, Math.max(MIN_RISK_PCT, value));
}

export function clampDailyLossPct(value: number): number {
  return Math.min(MAX_DAILY_LOSS_PCT, Math.max(0, value));
}
