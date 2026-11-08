import type { IndicatorKind, IndicatorSpec } from "@/lib/strategy/schema";

/**
 * Metadatos de cada indicador: nombre corto, categoría, parámetros por defecto
 * y una descripción para el editor. Es la única tabla que hay que tocar cuando
 * se añade un indicador nuevo al catálogo del esquema.
 */

export type IndicatorCategory =
  | "medias"
  | "osciladores"
  | "macd"
  | "bandas"
  | "volumen";

export interface IndicatorKindMeta {
  kind: IndicatorKind;
  /** Nombre corto que se muestra en listas y condiciones. */
  label: string;
  category: IndicatorCategory;
  defaultPeriod: number;
  defaultPeriod2?: number;
  defaultPeriod3?: number;
  defaultMultiplier?: number;
  /** Algunos indicadores acumulados no usan periodo (OBV, A/D, VWAP…). */
  usesPeriod?: boolean;
  description: string;
}

export const INDICATOR_CATEGORIES: Array<{
  id: IndicatorCategory;
  label: string;
}> = [
  { id: "medias", label: "Medias" },
  { id: "osciladores", label: "Osciladores" },
  { id: "macd", label: "MACD y PPO" },
  { id: "bandas", label: "Bandas y canales" },
  { id: "volumen", label: "Volatilidad y volumen" },
];

export const INDICATOR_META: Record<IndicatorKind, IndicatorKindMeta> = {
  sma: {
    kind: "sma",
    label: "SMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media móvil simple: promedio aritmético del precio.",
  },
  ema: {
    kind: "ema",
    label: "EMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media móvil exponencial: da más peso a las velas recientes.",
  },
  wma: {
    kind: "wma",
    label: "WMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media móvil ponderada: el peso crece de forma lineal.",
  },
  smma: {
    kind: "smma",
    label: "SMMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media suavizada de Wilder (RMA), la que usa el RSI y el ATR.",
  },
  hma: {
    kind: "hma",
    label: "HMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media de Hull: rápida y con menos retardo que la EMA.",
  },
  dema: {
    kind: "dema",
    label: "DEMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Doble EMA: reduce el retardo aplicando dos suavizados.",
  },
  tema: {
    kind: "tema",
    label: "TEMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Triple EMA: todavía menos retardo en tendencias largas.",
  },
  vwma: {
    kind: "vwma",
    label: "VWMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media ponderada por volumen: pesa más las velas con actividad.",
  },
  kama: {
    kind: "kama",
    label: "KAMA",
    category: "medias",
    defaultPeriod: 20,
    description: "Media adaptativa de Kaufman: acelera en tendencia y frena en lateral.",
  },
  rsi: {
    kind: "rsi",
    label: "RSI",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Índice de fuerza relativa de Wilder (0-100).",
  },
  stochK: {
    kind: "stochK",
    label: "Stoch %K",
    category: "osciladores",
    defaultPeriod: 14,
    defaultPeriod2: 3,
    description: "Línea rápida del oscilador estocástico (0-100).",
  },
  stochD: {
    kind: "stochD",
    label: "Stoch %D",
    category: "osciladores",
    defaultPeriod: 14,
    defaultPeriod2: 3,
    description: "Señal del estocástico: media de %K.",
  },
  stochRsiK: {
    kind: "stochRsiK",
    label: "StochRSI %K",
    category: "osciladores",
    defaultPeriod: 14,
    defaultPeriod2: 14,
    defaultPeriod3: 3,
    description: "Estocástico aplicado al RSI: mide la posición del RSI en su rango.",
  },
  stochRsiD: {
    kind: "stochRsiD",
    label: "StochRSI %D",
    category: "osciladores",
    defaultPeriod: 14,
    defaultPeriod2: 14,
    defaultPeriod3: 3,
    description: "Señal suavizada del estocástico del RSI.",
  },
  williamsR: {
    kind: "williamsR",
    label: "Williams %R",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Posición del cierre dentro del rango reciente (-100 a 0).",
  },
  cci: {
    kind: "cci",
    label: "CCI",
    category: "osciladores",
    defaultPeriod: 20,
    description: "Índice de canal de materias primas: desviación del precio típico.",
  },
  roc: {
    kind: "roc",
    label: "ROC",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Tasa de cambio porcentual frente a N velas atrás.",
  },
  momentum: {
    kind: "momentum",
    label: "Momentum",
    category: "osciladores",
    defaultPeriod: 10,
    description: "Diferencia de precio frente a N velas atrás.",
  },
  trix: {
    kind: "trix",
    label: "TRIX",
    category: "osciladores",
    defaultPeriod: 15,
    description: "Tasa de cambio de una triple EMA: filtra ruido y mide tendencia.",
  },
  dpo: {
    kind: "dpo",
    label: "DPO",
    category: "osciladores",
    defaultPeriod: 20,
    description: "Oscilador desviado del precio: separa el ciclo de la tendencia.",
  },
  cmo: {
    kind: "cmo",
    label: "CMO",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Oscilador de momento de Chande (-100 a 100).",
  },
  rvi: {
    kind: "rvi",
    label: "RVI",
    category: "osciladores",
    defaultPeriod: 10,
    description: "Índice de vigor relativo: cierre frente al rango de la vela.",
  },
  adx: {
    kind: "adx",
    label: "ADX",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Fuerza de la tendencia (0-100), sin indicar la dirección.",
  },
  plusDI: {
    kind: "plusDI",
    label: "+DI",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Componente direccional alcista del sistema ADX.",
  },
  minusDI: {
    kind: "minusDI",
    label: "−DI",
    category: "osciladores",
    defaultPeriod: 14,
    description: "Componente direccional bajista del sistema ADX.",
  },
  aroonUp: {
    kind: "aroonUp",
    label: "Aroon ↑",
    category: "osciladores",
    defaultPeriod: 25,
    description: "Fuerza alcista de Aroon: proximidad del máximo reciente.",
  },
  aroonDown: {
    kind: "aroonDown",
    label: "Aroon ↓",
    category: "osciladores",
    defaultPeriod: 25,
    description: "Fuerza bajista de Aroon: proximidad del mínimo reciente.",
  },
  aroonOsc: {
    kind: "aroonOsc",
    label: "Aroon osc",
    category: "osciladores",
    defaultPeriod: 25,
    description: "Diferencia entre Aroon alcista y bajista (-100 a 100).",
  },
  ultimate: {
    kind: "ultimate",
    label: "Ultimate",
    category: "osciladores",
    defaultPeriod: 7,
    defaultPeriod2: 14,
    defaultPeriod3: 28,
    description: "Oscilador de Larry Williams con tres periodos ponderados.",
  },
  macd: {
    kind: "macd",
    label: "MACD",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "Diferencia entre la EMA rápida y la lenta.",
  },
  macdSignal: {
    kind: "macdSignal",
    label: "MACD señal",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "EMA de la línea MACD; sus cruces generan señales.",
  },
  macdHist: {
    kind: "macdHist",
    label: "MACD hist",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "Histograma: MACD menos su línea de señal.",
  },
  ppo: {
    kind: "ppo",
    label: "PPO",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "MACD en porcentaje: comparable entre activos de distinto precio.",
  },
  ppoSignal: {
    kind: "ppoSignal",
    label: "PPO señal",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "EMA de la línea PPO.",
  },
  ppoHist: {
    kind: "ppoHist",
    label: "PPO hist",
    category: "macd",
    defaultPeriod: 12,
    defaultPeriod2: 26,
    defaultPeriod3: 9,
    description: "Histograma del PPO.",
  },
  bollingerUpper: {
    kind: "bollingerUpper",
    label: "BB sup",
    category: "bandas",
    defaultPeriod: 20,
    defaultMultiplier: 2,
    description: "Banda superior de Bollinger: media + N desviaciones.",
  },
  bollingerMiddle: {
    kind: "bollingerMiddle",
    label: "BB med",
    category: "bandas",
    defaultPeriod: 20,
    defaultMultiplier: 2,
    description: "Banda central de Bollinger: media simple.",
  },
  bollingerLower: {
    kind: "bollingerLower",
    label: "BB inf",
    category: "bandas",
    defaultPeriod: 20,
    defaultMultiplier: 2,
    description: "Banda inferior de Bollinger: media − N desviaciones.",
  },
  bollingerPercentB: {
    kind: "bollingerPercentB",
    label: "BB %B",
    category: "bandas",
    defaultPeriod: 20,
    defaultMultiplier: 2,
    description: "Posición del precio entre las bandas (0 = inferior, 1 = superior).",
  },
  bollingerBandwidth: {
    kind: "bollingerBandwidth",
    label: "BB ancho",
    category: "bandas",
    defaultPeriod: 20,
    defaultMultiplier: 2,
    description: "Ancho de las bandas en porcentaje: mide la compresión.",
  },
  keltnerUpper: {
    kind: "keltnerUpper",
    label: "Kelt sup",
    category: "bandas",
    defaultPeriod: 20,
    defaultPeriod2: 14,
    defaultMultiplier: 2,
    description: "Canal de Keltner superior: EMA + N ATR.",
  },
  keltnerMiddle: {
    kind: "keltnerMiddle",
    label: "Kelt med",
    category: "bandas",
    defaultPeriod: 20,
    defaultPeriod2: 14,
    defaultMultiplier: 2,
    description: "Canal de Keltner central: EMA.",
  },
  keltnerLower: {
    kind: "keltnerLower",
    label: "Kelt inf",
    category: "bandas",
    defaultPeriod: 20,
    defaultPeriod2: 14,
    defaultMultiplier: 2,
    description: "Canal de Keltner inferior: EMA − N ATR.",
  },
  donchianUpper: {
    kind: "donchianUpper",
    label: "Donch sup",
    category: "bandas",
    defaultPeriod: 20,
    description: "Máximo de las últimas N velas.",
  },
  donchianMiddle: {
    kind: "donchianMiddle",
    label: "Donch med",
    category: "bandas",
    defaultPeriod: 20,
    description: "Punto medio del canal de Donchian.",
  },
  donchianLower: {
    kind: "donchianLower",
    label: "Donch inf",
    category: "bandas",
    defaultPeriod: 20,
    description: "Mínimo de las últimas N velas.",
  },
  supertrend: {
    kind: "supertrend",
    label: "SuperTrend",
    category: "bandas",
    defaultPeriod: 10,
    defaultMultiplier: 3,
    description: "Línea de tendencia basada en ATR: cambia de lado con el precio.",
  },
  supertrendDirection: {
    kind: "supertrendDirection",
    label: "ST dirección",
    category: "bandas",
    defaultPeriod: 10,
    defaultMultiplier: 3,
    description: "Dirección del SuperTrend: 1 alcista, -1 bajista.",
  },
  ichimokuTenkan: {
    kind: "ichimokuTenkan",
    label: "Ichi tenkan",
    category: "bandas",
    defaultPeriod: 9,
    description: "Línea de conversión de Ichimoku (tenkan-sen).",
  },
  ichimokuKijun: {
    kind: "ichimokuKijun",
    label: "Ichi kijun",
    category: "bandas",
    defaultPeriod: 26,
    description: "Línea base de Ichimoku (kijun-sen).",
  },
  ichimokuSpanA: {
    kind: "ichimokuSpanA",
    label: "Ichi span A",
    category: "bandas",
    defaultPeriod: 9,
    defaultPeriod2: 26,
    description: "Senkou span A: media de tenkan y kijun.",
  },
  ichimokuSpanB: {
    kind: "ichimokuSpanB",
    label: "Ichi span B",
    category: "bandas",
    defaultPeriod: 52,
    description: "Senkou span B: rango de las últimas N velas.",
  },
  atr: {
    kind: "atr",
    label: "ATR",
    category: "volumen",
    defaultPeriod: 14,
    description: "Average True Range: volatilidad media en precio.",
  },
  natr: {
    kind: "natr",
    label: "NATR",
    category: "volumen",
    defaultPeriod: 14,
    description: "ATR normalizado: volatilidad en porcentaje del precio.",
  },
  stddev: {
    kind: "stddev",
    label: "StdDev",
    category: "volumen",
    defaultPeriod: 20,
    description: "Desviación típica del precio en N velas.",
  },
  variance: {
    kind: "variance",
    label: "Varianza",
    category: "volumen",
    defaultPeriod: 20,
    description: "Varianza del precio en N velas (desviación al cuadrado).",
  },
  trueRange: {
    kind: "trueRange",
    label: "True range",
    category: "volumen",
    defaultPeriod: 1,
    usesPeriod: false,
    description: "Rango verdadero de la vela: máximo, mínimo y cierre anterior.",
  },
  obv: {
    kind: "obv",
    label: "OBV",
    category: "volumen",
    defaultPeriod: 1,
    usesPeriod: false,
    description: "On Balance Volume: volumen acumulado según la dirección del cierre.",
  },
  mfi: {
    kind: "mfi",
    label: "MFI",
    category: "volumen",
    defaultPeriod: 14,
    description: "Money Flow Index: RSI ponderado por volumen (0-100).",
  },
  adLine: {
    kind: "adLine",
    label: "A/D",
    category: "volumen",
    defaultPeriod: 1,
    usesPeriod: false,
    description: "Línea de acumulación/distribución de volumen.",
  },
  cmf: {
    kind: "cmf",
    label: "CMF",
    category: "volumen",
    defaultPeriod: 20,
    description: "Chaikin Money Flow: presión de compra o venta con volumen.",
  },
  vwap: {
    kind: "vwap",
    label: "VWAP",
    category: "volumen",
    defaultPeriod: 1,
    usesPeriod: false,
    description: "Precio medio ponderado por volumen; se reinicia cada día.",
  },
  volumeSma: {
    kind: "volumeSma",
    label: "Vol SMA",
    category: "volumen",
    defaultPeriod: 20,
    description: "Media simple del volumen de las últimas N velas.",
  },
  forceIndex: {
    kind: "forceIndex",
    label: "Force",
    category: "volumen",
    defaultPeriod: 13,
    description: "Índice de fuerza: cambio de precio multiplicado por volumen.",
  },
  easeOfMovement: {
    kind: "easeOfMovement",
    label: "EOM",
    category: "volumen",
    defaultPeriod: 14,
    description: "Facilidad de movimiento: desplazamiento del precio por unidad de volumen.",
  },
  awesomeOscillator: {
    kind: "awesomeOscillator",
    label: "AO",
    category: "volumen",
    defaultPeriod: 5,
    defaultPeriod2: 34,
    description: "Awesome Oscillator: diferencia de medias del precio medio.",
  },
};

/** Parámetros efectivos de un indicador, aplicando los valores por defecto. */
export function indicatorParams(spec: IndicatorSpec): {
  period: number;
  period2: number;
  period3: number;
  multiplier: number;
} {
  const meta = INDICATOR_META[spec.kind];
  return {
    period: spec.period,
    period2: spec.period2 ?? meta.defaultPeriod2 ?? spec.period,
    period3: spec.period3 ?? meta.defaultPeriod3 ?? spec.period2 ?? meta.defaultPeriod2 ?? spec.period,
    multiplier: spec.multiplier ?? meta.defaultMultiplier ?? 2,
  };
}

/** Id válido para el esquema: camelCase del tipo → snake_case. */
export function indicatorKindSlug(kind: IndicatorKind): string {
  return kind
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-z0-9_]/g, "_")
    .toLowerCase();
}

/** Etiqueta compacta, p. ej. «MACD 12/26/9» o «BB sup 20·2». */
export function indicatorLabel(spec: IndicatorSpec): string {
  const meta = INDICATOR_META[spec.kind];
  const params = indicatorParams(spec);

  if (meta.usesPeriod === false) {
    return meta.label;
  }
  if (meta.defaultMultiplier !== undefined) {
    const periods =
      meta.defaultPeriod2 !== undefined
        ? `${params.period}/${params.period2}`
        : `${params.period}`;
    return `${meta.label} ${periods}·${params.multiplier}`;
  }
  if (meta.defaultPeriod3 !== undefined) {
    return `${meta.label} ${params.period}/${params.period2}/${params.period3}`;
  }
  if (meta.defaultPeriod2 !== undefined) {
    return `${meta.label} ${params.period}/${params.period2}`;
  }
  return `${meta.label} ${params.period}`;
}

/** Indicadores cuyos periodos secundarios son configurables en el editor. */
export function editableParamFields(kind: IndicatorKind): {
  period: boolean;
  period2: boolean;
  period3: boolean;
  multiplier: boolean;
} {
  const meta = INDICATOR_META[kind];
  return {
    period: meta.usesPeriod !== false,
    period2: meta.defaultPeriod2 !== undefined,
    period3: meta.defaultPeriod3 !== undefined,
    multiplier: meta.defaultMultiplier !== undefined,
  };
}
