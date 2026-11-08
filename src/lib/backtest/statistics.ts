/**
 * Estadística para no engañarnos con un backtest bonito.
 *
 * - **PSR** (Probabilistic Sharpe Ratio): probabilidad de que el Sharpe real
 *   sea mayor que un umbral (0 por defecto), ajustando por longitud de muestra,
 *   asimetría y curtosis.
 * - **DSR** (Deflated Sharpe Ratio): el mismo cálculo pero descontando el
 *   mejor Sharpe que cabría esperar por azar tras probar `N` configuraciones.
 *
 * No sustituyen a un walk-forward ni a datos out-of-sample: son una vacuna
 * contra leer un Sharpe aislado como si fuera una verdad.
 */

export interface ReturnMoments {
  mean: number;
  deviation: number;
  skewness: number;
  kurtosis: number;
  samples: number;
}

export interface SharpeInput {
  /** Sharpe por barra (sin anualizar). */
  sharpePerBar: number;
  samples: number;
  skewness: number;
  kurtosis: number;
}

const EULER_GAMMA = 0.5772156649015329;

/** CDF de la normal estándar (Abramowitz & Stegun 7.1.26). */
export function normalCdf(value: number): number {
  if (!Number.isFinite(value)) return value < 0 ? 0 : 1;

  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t -
      0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-x * x));

  return 0.5 * (1 + sign * erf);
}

/**
 * Inversa de la normal estándar (algoritmo de Acklam). Se usa para calcular el
 * Sharpe máximo esperado tras N pruebas.
 */
export function normalQuantile(probability: number): number {
  if (probability <= 0) return -Infinity;
  if (probability >= 1) return Infinity;

  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];

  const low = 0.02425;
  const high = 1 - low;

  if (probability < low) {
    const q = Math.sqrt(-2 * Math.log(probability));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }

  if (probability > high) {
    const q = Math.sqrt(-2 * Math.log(1 - probability));
    return (
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }

  const q = probability - 0.5;
  const r = q * q;
  return (
    (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

/** Momentos de una serie de retornos. Devuelve null si no hay muestra útil. */
export function returnMoments(values: number[]): ReturnMoments | null {
  if (values.length < 3) return null;

  const samples = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / samples;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / samples;
  const deviation = Math.sqrt(variance);
  if (!(deviation > 0)) return null;

  const m3 =
    values.reduce((sum, value) => sum + (value - mean) ** 3, 0) / samples;
  const m4 =
    values.reduce((sum, value) => sum + (value - mean) ** 4, 0) / samples;

  return {
    mean,
    deviation,
    skewness: m3 / deviation ** 3,
    kurtosis: m4 / deviation ** 4,
    samples,
  };
}

/**
 * Probabilidad de que el Sharpe real supere `benchmarkSharpe`. Devuelve 0..1.
 */
export function probabilisticSharpeRatio(
  input: SharpeInput,
  benchmarkSharpe = 0,
): number | null {
  const { sharpePerBar, samples, skewness, kurtosis } = input;

  if (
    !Number.isFinite(sharpePerBar) ||
    !Number.isFinite(skewness) ||
    !Number.isFinite(kurtosis) ||
    samples < 3
  ) {
    return null;
  }

  const variance =
    1 - skewness * sharpePerBar + ((kurtosis - 1) / 4) * sharpePerBar ** 2;
  if (!(variance > 0)) return null;

  const z =
    ((sharpePerBar - benchmarkSharpe) * Math.sqrt(samples - 1)) /
    Math.sqrt(variance);

  if (!Number.isFinite(z)) return null;
  return normalCdf(z);
}

/**
 * Sharpe máximo que cabría esperar por azar si se probaron `trials`
 * configuraciones independientes. Con 1 prueba es 0.
 */
export function expectedMaxSharpe(
  trials: number,
  trialVariance = 1,
): number {
  const count = Math.max(1, Math.floor(trials));
  if (count < 2) return 0;

  const first = normalQuantile(1 - 1 / count);
  const second = normalQuantile(1 - 1 / (count * Math.E));
  if (!Number.isFinite(first) || !Number.isFinite(second)) return 0;

  return (
    Math.sqrt(Math.max(0, trialVariance)) *
    ((1 - EULER_GAMMA) * first + EULER_GAMMA * second)
  );
}

/**
 * DSR: probabilidad (0..1) de que el Sharpe siga siendo positivo después de
 * descontar el máximo esperado por haber probado `trials` configuraciones.
 */
export function deflatedSharpeRatio(
  input: SharpeInput & { trials?: number; trialVariance?: number },
): number | null {
  const threshold = expectedMaxSharpe(
    input.trials ?? 1,
    input.trialVariance ?? 1,
  );
  return probabilisticSharpeRatio(input, threshold);
}
