import type { Candle } from "@/lib/market/types";
import type { IndicatorSpec } from "@/lib/strategy/schema";
import { indicatorParams } from "@/lib/strategy/indicator-meta";

/**
 * Series de indicadores. Cada serie tiene la misma longitud que las velas y
 * usa `null` mientras el indicador no tiene suficientes datos.
 */
export type Series = Array<number | null>;

type NumericSeries = number[];

function emptySeries(length: number): Series {
  return new Array(length).fill(null);
}

function sourceValues(candles: Candle[], source: IndicatorSpec["source"]) {
  return candles.map((candle) => candle[source]);
}

function average(values: NumericSeries): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function sma(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;

  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }

  return out;
}

/** Media simple sobre una serie que puede contener huecos. */
function smaSeries(values: Series, period: number): Series {
  const out = emptySeries(values.length);
  const window: number[] = [];

  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value === null) {
      window.length = 0;
      continue;
    }
    window.push(value);
    if (window.length > period) window.shift();
    if (window.length === period) out[i] = average(window);
  }

  return out;
}

function ema(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;

  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += values[i];

  let previous = seed / period;
  out[period - 1] = previous;

  for (let i = period; i < values.length; i += 1) {
    previous = values[i] * k + previous * (1 - k);
    out[i] = previous;
  }

  return out;
}

/** EMA sobre una serie con huecos (por ejemplo, la línea MACD). */
function emaSeries(values: Series, period: number): Series {
  const out = emptySeries(values.length);
  const k = 2 / (period + 1);
  let previous: number | null = null;
  let seed = 0;
  let count = 0;

  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value === null) continue;

    if (previous === null) {
      seed += value;
      count += 1;
      if (count === period) {
        previous = seed / period;
        out[i] = previous;
      }
      continue;
    }

    previous = value * k + previous * (1 - k);
    out[i] = previous;
  }

  return out;
}

function wma(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  const denominator = (period * (period + 1)) / 2;
  if (values.length < period) return out;

  for (let i = period - 1; i < values.length; i += 1) {
    let sum = 0;
    for (let j = 0; j < period; j += 1) {
      sum += values[i - j] * (period - j);
    }
    out[i] = sum / denominator;
  }

  return out;
}

function wmaSeries(values: Series, period: number): Series {
  const out = emptySeries(values.length);
  const denominator = (period * (period + 1)) / 2;

  for (let i = period - 1; i < values.length; i += 1) {
    let sum = 0;
    let valid = true;
    for (let j = 0; j < period; j += 1) {
      const value = values[i - j];
      if (value === null) {
        valid = false;
        break;
      }
      sum += value * (period - j);
    }
    if (valid) out[i] = sum / denominator;
  }

  return out;
}

/** Media suavizada de Wilder (RMA/SMMA). */
function smma(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;

  let previous = average(values.slice(0, period));
  out[period - 1] = previous;

  for (let i = period; i < values.length; i += 1) {
    previous = (previous * (period - 1) + values[i]) / period;
    out[i] = previous;
  }

  return out;
}

function hma(values: NumericSeries, period: number): Series {
  const half = Math.max(1, Math.floor(period / 2));
  const root = Math.max(1, Math.round(Math.sqrt(period)));
  const fast = wma(values, half);
  const slow = wma(values, period);
  const diff: Series = values.map((_, index) => {
    const a = fast[index];
    const b = slow[index];
    return a === null || b === null ? null : 2 * a - b;
  });
  return wmaSeries(diff, root);
}

function dema(values: NumericSeries, period: number): Series {
  const first = ema(values, period);
  const second = emaSeries(first, period);
  return values.map((_, index) => {
    const a = first[index];
    const b = second[index];
    return a === null || b === null ? null : 2 * a - b;
  });
}

function tema(values: NumericSeries, period: number): Series {
  const first = ema(values, period);
  const second = emaSeries(first, period);
  const third = emaSeries(second, period);
  return values.map((_, index) => {
    const a = first[index];
    const b = second[index];
    const c = third[index];
    return a === null || b === null || c === null
      ? null
      : 3 * a - 3 * b + c;
  });
}

function vwma(candles: Candle[], period: number, source: IndicatorSpec["source"]): Series {
  const out: Series = new Array(candles.length).fill(null);
  let sumPriceVolume = 0;
  let sumVolume = 0;

  for (let i = 0; i < candles.length; i += 1) {
    const volume = candles[i].volume;
    const price = candles[i][source];
    sumPriceVolume += price * volume;
    sumVolume += volume;

    if (i >= period) {
      sumPriceVolume -= candles[i - period][source] * candles[i - period].volume;
      sumVolume -= candles[i - period].volume;
    }

    if (i >= period - 1) {
      out[i] = sumVolume === 0 ? null : sumPriceVolume / sumVolume;
    }
  }

  return out;
}

/** Media adaptativa de Kaufman. */
function kama(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;

  const fast = 2 / (2 + 1);
  const slow = 2 / (30 + 1);
  let previous = average(values.slice(0, period));
  out[period - 1] = previous;

  for (let i = period; i < values.length; i += 1) {
    const change = Math.abs(values[i] - values[i - period]);
    let volatility = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      volatility += Math.abs(values[j] - values[j - 1]);
    }
    const efficiency = volatility === 0 ? 0 : change / volatility;
    const smoothing = Math.pow(efficiency * (fast - slow) + slow, 2);
    previous += smoothing * (values[i] - previous);
    out[i] = previous;
  }

  return out;
}

/** RSI de Wilder. */
export function rsi(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    const currentGain = delta > 0 ? delta : 0;
    const currentLoss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + currentGain) / period;
    avgLoss = (avgLoss * (period - 1) + currentLoss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return out;
}

/** ATR de Wilder sobre el rango verdadero. */
export function atr(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const ranges = trueRange(candles);
  let sum = 0;
  for (let i = 1; i <= period; i += 1) sum += ranges[i];
  let previous = sum / period;
  out[period] = previous;

  for (let i = period + 1; i < candles.length; i += 1) {
    previous = (previous * (period - 1) + ranges[i]) / period;
    out[i] = previous;
  }

  return out;
}

function trueRange(candles: Candle[]): NumericSeries {
  const out: NumericSeries = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i += 1) {
    const { high, low } = candles[i];
    const previousClose = candles[i - 1].close;
    out.push(
      Math.max(
        high - low,
        Math.abs(high - previousClose),
        Math.abs(low - previousClose),
      ),
    );
  }
  return out;
}

/** Desviación típica poblacional. */
function stddev(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    const window = values.slice(i - period + 1, i + 1);
    const mean = average(window);
    const variance =
      window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
    out[i] = Math.sqrt(variance);
  }
  return out;
}

function variance(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    const window = values.slice(i - period + 1, i + 1);
    const mean = average(window);
    out[i] =
      window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
  }
  return out;
}

function highest(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    let max = -Infinity;
    for (let j = i - period + 1; j <= i; j += 1) {
      if (values[j] > max) max = values[j];
    }
    out[i] = max;
  }
  return out;
}

function lowest(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    let min = Infinity;
    for (let j = i - period + 1; j <= i; j += 1) {
      if (values[j] < min) min = values[j];
    }
    out[i] = min;
  }
  return out;
}

function stochasticOfSeries(values: Series, period: number): Series {
  const out = emptySeries(values.length);
  for (let i = period - 1; i < values.length; i += 1) {
    let high = -Infinity;
    let low = Infinity;
    let valid = true;
    for (let j = i - period + 1; j <= i; j += 1) {
      const value = values[j];
      if (value === null) {
        valid = false;
        break;
      }
      if (value > high) high = value;
      if (value < low) low = value;
    }
    if (!valid) continue;
    const range = high - low;
    out[i] = range === 0 ? 50 : ((values[i] as number) - low) / range * 100;
  }
  return out;
}

function stochasticK(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  const highs = highest(
    candles.map((candle) => candle.high),
    period,
  );
  const lows = lowest(
    candles.map((candle) => candle.low),
    period,
  );

  for (let i = 0; i < candles.length; i += 1) {
    const high = highs[i];
    const low = lows[i];
    if (high === null || low === null) continue;
    const range = high - low;
    out[i] =
      range === 0 ? 50 : ((candles[i].close - low) / range) * 100;
  }
  return out;
}

function williamsR(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  const highs = highest(
    candles.map((candle) => candle.high),
    period,
  );
  const lows = lowest(
    candles.map((candle) => candle.low),
    period,
  );

  for (let i = 0; i < candles.length; i += 1) {
    const high = highs[i];
    const low = lows[i];
    if (high === null || low === null) continue;
    const range = high - low;
    out[i] =
      range === 0 ? 0 : ((high - candles[i].close) / range) * -100;
  }
  return out;
}

function cci(candles: Candle[], period: number): Series {
  const typical = candles.map(
    (candle) => (candle.high + candle.low + candle.close) / 3,
  );
  const mean = sma(typical, period);
  const out: Series = new Array(candles.length).fill(null);

  for (let i = period - 1; i < candles.length; i += 1) {
    const center = mean[i];
    if (center === null) continue;
    let deviation = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      deviation += Math.abs(typical[j] - center);
    }
    deviation /= period;
    out[i] = deviation === 0 ? 0 : (typical[i] - center) / (0.015 * deviation);
  }
  return out;
}

function roc(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period; i < values.length; i += 1) {
    const base = values[i - period];
    out[i] = base === 0 ? 0 : ((values[i] - base) / base) * 100;
  }
  return out;
}

function momentum(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  for (let i = period; i < values.length; i += 1) {
    out[i] = values[i] - values[i - period];
  }
  return out;
}

function trix(values: NumericSeries, period: number): Series {
  const third = emaSeries(
    emaSeries(ema(values, period), period),
    period,
  );
  const out = emptySeries(values.length);

  for (let i = 1; i < values.length; i += 1) {
    const previous = third[i - 1];
    const current = third[i];
    if (previous === null || current === null || previous === 0) continue;
    out[i] = ((current - previous) / previous) * 100;
  }
  return out;
}

function dpo(values: NumericSeries, period: number): Series {
  const mean = sma(values, period);
  const out: Series = new Array(values.length).fill(null);
  const shift = Math.floor(period / 2) + 1;

  for (let i = period - 1; i < values.length; i += 1) {
    const center = mean[i];
    if (center === null || i - shift < 0) continue;
    out[i] = values[i - shift] - center;
  }
  return out;
}

function cmo(values: NumericSeries, period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let gains = 0;
  let losses = 0;

  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta > 0) gains += delta;
    else losses -= delta;

    if (i > period) {
      const oldDelta = values[i - period] - values[i - period - 1];
      if (oldDelta > 0) gains -= oldDelta;
      else losses += oldDelta;
    }

    if (i >= period) {
      const total = gains + losses;
      out[i] = total === 0 ? 0 : ((gains - losses) / total) * 100;
    }
  }
  return out;
}

function rvi(candles: Candle[], period: number): Series {
  const numerator = candles.map((candle) => candle.close - candle.open);
  const denominator = candles.map((candle) => candle.high - candle.low);
  const avgNumerator = sma(numerator, period);
  const avgDenominator = sma(denominator, period);
  const out: Series = new Array(candles.length).fill(null);

  for (let i = 0; i < candles.length; i += 1) {
    const num = avgNumerator[i];
    const den = avgDenominator[i];
    if (num === null || den === null) continue;
    out[i] = den === 0 ? 0 : num / den;
  }
  return out;
}

function adxSystem(candles: Candle[], period: number): {
  adx: Series;
  plusDI: Series;
  minusDI: Series;
} {
  const length = candles.length;
  const adx = emptySeries(length);
  const plusDI = emptySeries(length);
  const minusDI = emptySeries(length);
  if (length <= period + 1) return { adx, plusDI, minusDI };

  let smoothedTR = 0;
  let smoothedPlus = 0;
  let smoothedMinus = 0;
  let dxSum = 0;
  let dxCount = 0;
  let previousAdx: number | null = null;

  for (let i = 1; i < length; i += 1) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    );

    if (i <= period) {
      smoothedTR += tr;
      smoothedPlus += plusDM;
      smoothedMinus += minusDM;
      continue;
    }

    smoothedTR = smoothedTR - smoothedTR / period + tr;
    smoothedPlus = smoothedPlus - smoothedPlus / period + plusDM;
    smoothedMinus = smoothedMinus - smoothedMinus / period + minusDM;

    const pdi = smoothedTR === 0 ? 0 : (smoothedPlus / smoothedTR) * 100;
    const mdi = smoothedTR === 0 ? 0 : (smoothedMinus / smoothedTR) * 100;
    plusDI[i] = pdi;
    minusDI[i] = mdi;

    const sum = pdi + mdi;
    const dx = sum === 0 ? 0 : (Math.abs(pdi - mdi) / sum) * 100;
    dxSum += dx;
    dxCount += 1;

    if (dxCount === period) {
      previousAdx = dxSum / period;
      adx[i] = previousAdx;
    } else if (previousAdx !== null) {
      previousAdx = (previousAdx * (period - 1) + dx) / period;
      adx[i] = previousAdx;
    }
  }

  return { adx, plusDI, minusDI };
}

function aroon(candles: Candle[], period: number): {
  up: Series;
  down: Series;
  osc: Series;
} {
  const length = candles.length;
  const up = emptySeries(length);
  const down = emptySeries(length);
  const osc = emptySeries(length);
  if (period < 1) return { up, down, osc };

  for (let i = period; i < length; i += 1) {
    let highIndex = i;
    let lowIndex = i;
    for (let j = i - period; j <= i; j += 1) {
      if (candles[j].high >= candles[highIndex].high) highIndex = j;
      if (candles[j].low <= candles[lowIndex].low) lowIndex = j;
    }
    const barsSinceHigh = i - highIndex;
    const barsSinceLow = i - lowIndex;
    const upValue = ((period - barsSinceHigh) / period) * 100;
    const downValue = ((period - barsSinceLow) / period) * 100;
    up[i] = upValue;
    down[i] = downValue;
    osc[i] = upValue - downValue;
  }

  return { up, down, osc };
}

function ultimate(candles: Candle[], p1: number, p2: number, p3: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  const buyingPressure: NumericSeries = [];
  const ranges: NumericSeries = [];

  for (let i = 0; i < candles.length; i += 1) {
    if (i === 0) {
      buyingPressure.push(candles[i].close - candles[i].low);
      ranges.push(candles[i].high - candles[i].low);
      continue;
    }
    const trueLow = Math.min(candles[i].low, candles[i - 1].close);
    const trueHigh = Math.max(candles[i].high, candles[i - 1].close);
    buyingPressure.push(candles[i].close - trueLow);
    ranges.push(trueHigh - trueLow);
  }

  const maxPeriod = Math.max(p1, p2, p3);
  for (let i = maxPeriod - 1; i < candles.length; i += 1) {
    const sum = (period: number) => {
      let bp = 0;
      let tr = 0;
      for (let j = i - period + 1; j <= i; j += 1) {
        bp += buyingPressure[j];
        tr += ranges[j];
      }
      return tr === 0 ? 0.5 : bp / tr;
    };
    out[i] = ((4 * sum(p1) + 2 * sum(p2) + sum(p3)) / 7) * 100;
  }
  return out;
}

function macd(
  values: NumericSeries,
  fast: number,
  slow: number,
  signalPeriod: number,
  percentage: boolean,
): { line: Series; signal: Series; hist: Series } {
  const fastEma = ema(values, fast);
  const slowEma = ema(values, slow);
  const line: Series = values.map((_, index) => {
    const a = fastEma[index];
    const b = slowEma[index];
    if (a === null || b === null) return null;
    return percentage ? (b === 0 ? 0 : ((a - b) / b) * 100) : a - b;
  });
  const signal = emaSeries(line, signalPeriod);
  const hist: Series = values.map((_, index) => {
    const a = line[index];
    const b = signal[index];
    return a === null || b === null ? null : a - b;
  });
  return { line, signal, hist };
}

function bollinger(
  values: NumericSeries,
  period: number,
  multiplier: number,
): {
  upper: Series;
  middle: Series;
  lower: Series;
  percentB: Series;
  bandwidth: Series;
} {
  const middle = sma(values, period);
  const deviation = stddev(values, period);
  const upper = emptySeries(values.length);
  const lower = emptySeries(values.length);
  const percentB = emptySeries(values.length);
  const bandwidth = emptySeries(values.length);

  for (let i = 0; i < values.length; i += 1) {
    const center = middle[i];
    const std = deviation[i];
    if (center === null || std === null) continue;
    const high = center + multiplier * std;
    const low = center - multiplier * std;
    upper[i] = high;
    lower[i] = low;
    percentB[i] = high === low ? 0.5 : (values[i] - low) / (high - low);
    bandwidth[i] = center === 0 ? 0 : ((high - low) / center) * 100;
  }

  return { upper, middle, lower, percentB, bandwidth };
}

function keltner(
  candles: Candle[],
  period: number,
  atrPeriod: number,
  multiplier: number,
): { upper: Series; middle: Series; lower: Series } {
  const middle = ema(
    candles.map((candle) => candle.close),
    period,
  );
  const range = atr(candles, atrPeriod);
  const upper = emptySeries(candles.length);
  const lower = emptySeries(candles.length);

  for (let i = 0; i < candles.length; i += 1) {
    const center = middle[i];
    const value = range[i];
    if (center === null || value === null) continue;
    upper[i] = center + multiplier * value;
    lower[i] = center - multiplier * value;
  }

  return { upper, middle, lower };
}

function donchian(
  candles: Candle[],
  period: number,
): { upper: Series; middle: Series; lower: Series } {
  const upper = highest(
    candles.map((candle) => candle.high),
    period,
  );
  const lower = lowest(
    candles.map((candle) => candle.low),
    period,
  );
  const middle = emptySeries(candles.length);

  for (let i = 0; i < candles.length; i += 1) {
    const high = upper[i];
    const low = lower[i];
    if (high === null || low === null) continue;
    middle[i] = (high + low) / 2;
  }

  return { upper, middle, lower };
}

function supertrend(
  candles: Candle[],
  period: number,
  multiplier: number,
): { line: Series; direction: Series } {
  const line = emptySeries(candles.length);
  const direction = emptySeries(candles.length);
  const range = atr(candles, period);
  let previousUpper: number | null = null;
  let previousLower: number | null = null;
  let previousLine: number | null = null;
  let previousClose: number | null = null;
  let trend = 1;

  for (let i = period; i < candles.length; i += 1) {
    const atrValue = range[i];
    if (atrValue === null) continue;

    const middle = (candles[i].high + candles[i].low) / 2;
    let upper = middle + multiplier * atrValue;
    let lower = middle - multiplier * atrValue;

    if (previousUpper !== null && previousClose !== null) {
      if (upper > previousUpper && previousClose <= previousUpper) {
        upper = previousUpper;
      }
    }
    if (previousLower !== null && previousClose !== null) {
      if (lower < previousLower && previousClose >= previousLower) {
        lower = previousLower;
      }
    }

    if (previousLine === null) {
      trend = 1;
      line[i] = lower;
    } else if (previousLine === previousUpper) {
      trend = candles[i].close > upper ? 1 : -1;
      line[i] = trend === 1 ? lower : upper;
    } else {
      trend = candles[i].close < lower ? -1 : 1;
      line[i] = trend === 1 ? lower : upper;
    }

    direction[i] = trend;
    previousUpper = upper;
    previousLower = lower;
    previousLine = line[i];
    previousClose = candles[i].close;
  }

  return { line, direction };
}

function ichimoku(
  candles: Candle[],
  tenkanPeriod: number,
  kijunPeriod: number,
  spanBPeriod: number,
): {
  tenkan: Series;
  kijun: Series;
  spanA: Series;
  spanB: Series;
} {
  const highs = candles.map((candle) => candle.high);
  const lows = candles.map((candle) => candle.low);
  const tenkanHigh = highest(highs, tenkanPeriod);
  const tenkanLow = lowest(lows, tenkanPeriod);
  const kijunHigh = highest(highs, kijunPeriod);
  const kijunLow = lowest(lows, kijunPeriod);
  const spanBHigh = highest(highs, spanBPeriod);
  const spanBLow = lowest(lows, spanBPeriod);
  const tenkan = emptySeries(candles.length);
  const kijun = emptySeries(candles.length);
  const spanA = emptySeries(candles.length);
  const spanB = emptySeries(candles.length);

  for (let i = 0; i < candles.length; i += 1) {
    const th = tenkanHigh[i];
    const tl = tenkanLow[i];
    const kh = kijunHigh[i];
    const kl = kijunLow[i];
    const sh = spanBHigh[i];
    const sl = spanBLow[i];

    if (th !== null && tl !== null) tenkan[i] = (th + tl) / 2;
    if (kh !== null && kl !== null) kijun[i] = (kh + kl) / 2;
    if (tenkan[i] !== null && kijun[i] !== null) {
      spanA[i] = ((tenkan[i] as number) + (kijun[i] as number)) / 2;
    }
    if (sh !== null && sl !== null) spanB[i] = (sh + sl) / 2;
  }

  return { tenkan, kijun, spanA, spanB };
}

function obv(candles: Candle[]): Series {
  const out: Series = new Array(candles.length).fill(null);
  let value = 0;
  out[0] = 0;

  for (let i = 1; i < candles.length; i += 1) {
    if (candles[i].close > candles[i - 1].close) value += candles[i].volume;
    else if (candles[i].close < candles[i - 1].close) value -= candles[i].volume;
    out[i] = value;
  }
  return out;
}

function mfi(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  const typical = candles.map(
    (candle) => (candle.high + candle.low + candle.close) / 3,
  );

  for (let i = period; i < candles.length; i += 1) {
    let positive = 0;
    let negative = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const flow = typical[j] * candles[j].volume;
      if (typical[j] > typical[j - 1]) positive += flow;
      else if (typical[j] < typical[j - 1]) negative += flow;
    }
    if (positive + negative === 0) {
      out[i] = 50;
    } else if (negative === 0) {
      out[i] = 100;
    } else {
      out[i] = 100 - 100 / (1 + positive / negative);
    }
  }
  return out;
}

function accumulationDistribution(candles: Candle[]): Series {
  const out: Series = new Array(candles.length).fill(null);
  let value = 0;

  for (let i = 0; i < candles.length; i += 1) {
    const { high, low, close, volume } = candles[i];
    const range = high - low;
    const multiplier = range === 0 ? 0 : ((close - low) - (high - close)) / range;
    value += multiplier * volume;
    out[i] = value;
  }
  return out;
}

function cmf(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  const flow: NumericSeries = [];
  const volumes: NumericSeries = [];

  for (const candle of candles) {
    const range = candle.high - candle.low;
    const multiplier =
      range === 0
        ? 0
        : ((candle.close - candle.low) - (candle.high - candle.close)) / range;
    flow.push(multiplier * candle.volume);
    volumes.push(candle.volume);
  }

  for (let i = period - 1; i < candles.length; i += 1) {
    let flowSum = 0;
    let volumeSum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      flowSum += flow[j];
      volumeSum += volumes[j];
    }
    out[i] = volumeSum === 0 ? 0 : flowSum / volumeSum;
  }
  return out;
}

function vwap(candles: Candle[]): Series {
  const out: Series = new Array(candles.length).fill(null);
  let cumulativePriceVolume = 0;
  let cumulativeVolume = 0;
  let currentDay = -1;

  for (let i = 0; i < candles.length; i += 1) {
    const day = Math.floor(candles[i].time / 86_400_000);
    if (day !== currentDay) {
      currentDay = day;
      cumulativePriceVolume = 0;
      cumulativeVolume = 0;
    }

    const typical =
      (candles[i].high + candles[i].low + candles[i].close) / 3;
    cumulativePriceVolume += typical * candles[i].volume;
    cumulativeVolume += candles[i].volume;
    out[i] =
      cumulativeVolume === 0 ? typical : cumulativePriceVolume / cumulativeVolume;
  }
  return out;
}

function forceIndex(candles: Candle[], period: number): Series {
  const raw: NumericSeries = [0];
  for (let i = 1; i < candles.length; i += 1) {
    raw.push((candles[i].close - candles[i - 1].close) * candles[i].volume);
  }
  return ema(raw, period);
}

function easeOfMovement(candles: Candle[], period: number): Series {
  const raw: NumericSeries = [0];
  for (let i = 1; i < candles.length; i += 1) {
    const distance =
      (candles[i].high + candles[i].low) / 2 -
      (candles[i - 1].high + candles[i - 1].low) / 2;
    const range = candles[i].high - candles[i].low;
    const boxRatio = range === 0 ? 0 : candles[i].volume / range;
    raw.push(boxRatio === 0 ? 0 : distance / boxRatio);
  }
  return sma(raw, period);
}

function awesomeOscillator(
  candles: Candle[],
  fast: number,
  slow: number,
): Series {
  const median = candles.map((candle) => (candle.high + candle.low) / 2);
  const fastSma = sma(median, fast);
  const slowSma = sma(median, slow);
  const out: Series = new Array(candles.length).fill(null);

  for (let i = 0; i < candles.length; i += 1) {
    const a = fastSma[i];
    const b = slowSma[i];
    if (a !== null && b !== null) out[i] = a - b;
  }
  return out;
}

export function computeIndicator(
  candles: Candle[],
  spec: IndicatorSpec,
): Series {
  const params = indicatorParams(spec);
  const values = sourceValues(candles, spec.source);
  const close = candles.map((candle) => candle.close);

  switch (spec.kind) {
    case "sma":
      return sma(values, params.period);
    case "ema":
      return ema(values, params.period);
    case "wma":
      return wma(values, params.period);
    case "smma":
      return smma(values, params.period);
    case "hma":
      return hma(values, params.period);
    case "dema":
      return dema(values, params.period);
    case "tema":
      return tema(values, params.period);
    case "vwma":
      return vwma(candles, params.period, spec.source);
    case "kama":
      return kama(values, params.period);
    case "rsi":
      return rsi(values, params.period);
    case "stochK":
      return stochasticK(candles, params.period);
    case "stochD":
      return smaSeries(stochasticK(candles, params.period), params.period2);
    case "stochRsiK":
      return stochasticOfSeries(rsi(values, params.period), params.period2);
    case "stochRsiD":
      return smaSeries(
        stochasticOfSeries(rsi(values, params.period), params.period2),
        params.period3,
      );
    case "williamsR":
      return williamsR(candles, params.period);
    case "cci":
      return cci(candles, params.period);
    case "roc":
      return roc(values, params.period);
    case "momentum":
      return momentum(values, params.period);
    case "trix":
      return trix(values, params.period);
    case "dpo":
      return dpo(values, params.period);
    case "cmo":
      return cmo(values, params.period);
    case "rvi":
      return rvi(candles, params.period);
    case "adx":
      return adxSystem(candles, params.period).adx;
    case "plusDI":
      return adxSystem(candles, params.period).plusDI;
    case "minusDI":
      return adxSystem(candles, params.period).minusDI;
    case "aroonUp":
      return aroon(candles, params.period).up;
    case "aroonDown":
      return aroon(candles, params.period).down;
    case "aroonOsc":
      return aroon(candles, params.period).osc;
    case "ultimate":
      return ultimate(candles, params.period, params.period2, params.period3);
    case "macd":
      return macd(values, params.period, params.period2, params.period3, false)
        .line;
    case "macdSignal":
      return macd(values, params.period, params.period2, params.period3, false)
        .signal;
    case "macdHist":
      return macd(values, params.period, params.period2, params.period3, false)
        .hist;
    case "ppo":
      return macd(values, params.period, params.period2, params.period3, true)
        .line;
    case "ppoSignal":
      return macd(values, params.period, params.period2, params.period3, true)
        .signal;
    case "ppoHist":
      return macd(values, params.period, params.period2, params.period3, true)
        .hist;
    case "bollingerUpper":
      return bollinger(values, params.period, params.multiplier).upper;
    case "bollingerMiddle":
      return bollinger(values, params.period, params.multiplier).middle;
    case "bollingerLower":
      return bollinger(values, params.period, params.multiplier).lower;
    case "bollingerPercentB":
      return bollinger(values, params.period, params.multiplier).percentB;
    case "bollingerBandwidth":
      return bollinger(values, params.period, params.multiplier).bandwidth;
    case "keltnerUpper":
      return keltner(candles, params.period, params.period2, params.multiplier)
        .upper;
    case "keltnerMiddle":
      return keltner(candles, params.period, params.period2, params.multiplier)
        .middle;
    case "keltnerLower":
      return keltner(candles, params.period, params.period2, params.multiplier)
        .lower;
    case "donchianUpper":
      return donchian(candles, params.period).upper;
    case "donchianMiddle":
      return donchian(candles, params.period).middle;
    case "donchianLower":
      return donchian(candles, params.period).lower;
    case "supertrend":
      return supertrend(candles, params.period, params.multiplier).line;
    case "supertrendDirection":
      return supertrend(candles, params.period, params.multiplier).direction;
    case "ichimokuTenkan":
      return ichimoku(candles, params.period, params.period2, params.period3)
        .tenkan;
    case "ichimokuKijun":
      return ichimoku(candles, params.period, params.period2, params.period3)
        .kijun;
    case "ichimokuSpanA":
      return ichimoku(candles, params.period, params.period2, params.period3)
        .spanA;
    case "ichimokuSpanB":
      return ichimoku(candles, params.period, params.period2, params.period3)
        .spanB;
    case "atr":
      return atr(candles, params.period);
    case "natr":
      return atr(candles, params.period).map((value, index) => {
        if (value === null) return null;
        return close[index] === 0 ? null : (value / close[index]) * 100;
      });
    case "stddev":
      return stddev(values, params.period);
    case "variance":
      return variance(values, params.period);
    case "trueRange":
      return trueRange(candles);
    case "obv":
      return obv(candles);
    case "mfi":
      return mfi(candles, params.period);
    case "adLine":
      return accumulationDistribution(candles);
    case "cmf":
      return cmf(candles, params.period);
    case "vwap":
      return vwap(candles);
    case "volumeSma":
      return sma(
        candles.map((candle) => candle.volume),
        params.period,
      );
    case "forceIndex":
      return forceIndex(candles, params.period);
    case "easeOfMovement":
      return easeOfMovement(candles, params.period);
    case "awesomeOscillator":
      return awesomeOscillator(candles, params.period, params.period2);
  }
}

/** Calcula todas las series de una estrategia, indexadas por id. */
export function computeIndicatorMap(
  candles: Candle[],
  specs: IndicatorSpec[],
): Record<string, Series> {
  const map: Record<string, Series> = {};
  for (const spec of specs) map[spec.id] = computeIndicator(candles, spec);
  return map;
}
