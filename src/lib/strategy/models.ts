import type { Timeframe } from "@/lib/market/types";
import {
  cloneStrategy,
  emaCrossStrategy,
  engulfingTrendStrategy,
  rsiMeanReversionStrategy,
} from "@/lib/strategy/presets";
import type { Strategy, TradingModel } from "@/lib/strategy/schema";

/**
 * Catálogo de modelos de bot del laboratorio.
 *
 * `full` = el motor puede simular la idea con las reglas de la plantilla.
 * `approx` = se aproxima con una estrategia equivalente, pero no es el modelo
 * real. `label` = el motor actual no puede simularlo; solo se guarda la
 * etiqueta y el editor lo avisa.
 */
export type ModelSupport = "full" | "approx" | "label";

export interface TradingModelInfo {
  id: TradingModel;
  label: string;
  tagline: string;
  description: string;
  horizon: string;
  timeframe: Timeframe;
  risk: "bajo" | "medio" | "alto" | "extremo";
  support: ModelSupport;
  note: string;
  /** Operaciones simultáneas sugeridas para este perfil. */
  maxOpenPositions: number;
  /** Cierre sugerido en múltiplos del riesgo inicial. 0 = objetivo de la estrategia. */
  closeAtR: number;
}

export const DEFAULT_MODEL: TradingModel = "trendFollowing";

export const TRADING_MODELS: TradingModelInfo[] = [
  {
    id: "scalping",
    label: "Scalping",
    tagline: "Segundos o minutos, muchas entradas y ganancias pequeñas.",
    description:
      "Busca movimientos muy cortos con stops ajustados. El coste por operación pesa mucho: spread, comisión y deslizamiento pueden comerse el resultado.",
    horizon: "Segundos o minutos",
    timeframe: "5m",
    risk: "alto",
    support: "full",
    note:
      "Usa 1m o 5m, stop por ATR corto y un límite de velas en la operación. Revisa los costes antes de confiar en el resultado.",
    maxOpenPositions: 5,
    closeAtR: 1.2,
  },
  {
    id: "dayTrading",
    label: "Day Trading",
    tagline: "Abre y cierra el mismo día, sin posiciones nocturnas.",
    description:
      "Opera dentro de la sesión y cierra antes del final del día. El filtro horario y el máximo de velas evitan dejar posiciones abiertas por la noche.",
    horizon: "Intradía",
    timeframe: "15m",
    risk: "medio",
    support: "full",
    note:
      "La plantilla limita la entrada a Londres/Nueva York y cierra por tiempo. Ajusta las horas a tu bróker y a la sesión que quieras operar.",
    maxOpenPositions: 3,
    closeAtR: 1.5,
  },
  {
    id: "swing",
    label: "Swing Trading",
    tagline: "Días o semanas, capturando movimientos más grandes.",
    description:
      "Aguanta la posición varios días con stops más amplios y menos operaciones. El coste de financiación nocturna (swap) importa.",
    horizon: "Días o semanas",
    timeframe: "4h",
    risk: "medio",
    support: "full",
    note:
      "Usa 4h o 1d, deja respirar el stop y revisa el swap diario en los costes.",
    maxOpenPositions: 1,
    closeAtR: 2,
  },
  {
    id: "position",
    label: "Position Trading",
    tagline: "Meses o años, tendencia amplia y poca actividad.",
    description:
      "Prioriza la tendencia de largo plazo y asume pocas operaciones. El laboratorio no usa datos fundamentales: se aproxima con tendencia y rupturas.",
    horizon: "Meses o años",
    timeframe: "1d",
    risk: "bajo",
    support: "full",
    note:
      "La plantilla usa tendencia de largo plazo y stops amplios. Los fundamentales no se simulan; revísalos fuera del laboratorio.",
    maxOpenPositions: 1,
    closeAtR: 0,
  },
  {
    id: "grid",
    label: "Grid Trading",
    tagline: "Órdenes escalonadas arriba y abajo del precio.",
    description:
      "El grid real coloca una malla de órdenes y acumula posiciones. El motor actual abre una posición por señal, así que aquí se aproxima con reversión a la media.",
    horizon: "Intradía o días",
    timeframe: "15m",
    risk: "alto",
    support: "approx",
    note:
      "Aproximación con reversión a la media, no una cuadrícula real. No simula varias órdenes abiertas ni el riesgo de acumular posiciones.",
    maxOpenPositions: 10,
    closeAtR: 0.8,
  },
  {
    id: "arbitrage",
    label: "Arbitraje",
    tagline: "Diferencias de precio entre mercados o exchanges.",
    description:
      "El arbitraje necesita dos mercados y ejecución simultánea. El laboratorio solo simula un activo, así que no puede reproducirlo.",
    horizon: "Segundos",
    timeframe: "1m",
    risk: "bajo",
    support: "label",
    note:
      "Solo etiqueta: el laboratorio no simula arbitraje entre mercados ni latencias de ejecución.",
    maxOpenPositions: 1,
    closeAtR: 0,
  },
  {
    id: "trendFollowing",
    label: "Trend Following",
    tagline: "La tendencia es tu amiga: compra fuerza y vende debilidad.",
    description:
      "Sigue la dirección dominante con medias y filtros de tendencia. Suele ganar poco porcentaje de veces, pero busca que las ganancias sean mayores que las pérdidas.",
    horizon: "Días o semanas",
    timeframe: "4h",
    risk: "medio",
    support: "full",
    note:
      "Usa cruces de medias y trailing. Es el modelo que mejor encaja con el motor actual.",
    maxOpenPositions: 2,
    closeAtR: 0,
  },
  {
    id: "martingale",
    label: "Martingala",
    tagline: "Duplica tras una pérdida para recuperar. Muy arriesgada.",
    description:
      "La martingala aumenta el tamaño después de cada pérdida. Una racha mala puede liquidar la cuenta. El motor actual no implementa ese sizing.",
    horizon: "Variable",
    timeframe: "5m",
    risk: "extremo",
    support: "label",
    note:
      "Solo etiqueta: el backtest no duplica posiciones tras perder. No uses el resultado para validar una martingala real.",
    maxOpenPositions: 1,
    closeAtR: 0,
  },
];

export function modelInfo(id: TradingModel | undefined): TradingModelInfo {
  return (
    TRADING_MODELS.find((item) => item.id === id) ??
    TRADING_MODELS.find((item) => item.id === DEFAULT_MODEL)!
  );
}

function dailyFilter(
  sessions: Array<"asia" | "london" | "overlap" | "newYork" | "offHours">,
  startHourUtc = 7,
  endHourUtc = 20,
): NonNullable<Strategy["timeFilter"]> {
  return {
    enabled: true,
    days: [1, 2, 3, 4, 5],
    startHourUtc,
    endHourUtc,
    sessions,
  };
}

function offFilter(): NonNullable<Strategy["timeFilter"]> {
  return {
    enabled: false,
    days: [1, 2, 3, 4, 5],
    startHourUtc: 0,
    endHourUtc: 23,
    sessions: [],
  };
}

function withModel(
  base: Strategy,
  model: TradingModel,
  patch: {
    timeframe: Timeframe;
    risk: Partial<Strategy["risk"]>;
    timeFilter: NonNullable<Strategy["timeFilter"]>;
  },
): Strategy {
  const next = cloneStrategy(base);
  return {
    ...next,
    model,
    timeframe: patch.timeframe,
    risk: { ...next.risk, ...patch.risk },
    timeFilter: patch.timeFilter,
  };
}

/**
 * Plantilla completa del modelo: reglas, temporalidad, riesgo y horario.
 * Devuelve null para los modelos que el motor no puede simular.
 */
export function modelTemplate(id: TradingModel): Strategy | null {
  switch (id) {
    case "scalping":
      return withModel(emaCrossStrategy, id, {
        timeframe: "5m",
        timeFilter: dailyFilter(["london", "overlap", "newYork"], 7, 20),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 0.5,
          maxLeverage: 5,
          stopLossMode: "atr",
          stopLossAtrMultiple: 1,
          takeProfitMode: "atr",
          takeProfitAtrMultiple: 1.5,
          trailingMode: "atr",
          trailingAtrMultiple: 0.8,
          maxBarsInTrade: 8,
          breakevenEnabled: true,
          breakevenTriggerPct: 0.4,
        },
      });
    case "dayTrading":
      return withModel(engulfingTrendStrategy, id, {
        timeframe: "15m",
        timeFilter: dailyFilter(["london", "overlap", "newYork"], 7, 20),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 1,
          stopLossMode: "atr",
          stopLossAtrMultiple: 1.5,
          takeProfitMode: "atr",
          takeProfitAtrMultiple: 2.5,
          trailingMode: "atr",
          trailingAtrMultiple: 1,
          maxBarsInTrade: 32,
          breakevenEnabled: true,
          breakevenTriggerPct: 0.8,
        },
      });
    case "swing":
      return withModel(rsiMeanReversionStrategy, id, {
        timeframe: "4h",
        timeFilter: offFilter(),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 1,
          stopLossMode: "atr",
          stopLossAtrMultiple: 2.5,
          takeProfitMode: "atr",
          takeProfitAtrMultiple: 5,
          trailingMode: "atr",
          trailingAtrMultiple: 2,
          maxBarsInTrade: 180,
        },
      });
    case "position":
      return withModel(emaCrossStrategy, id, {
        timeframe: "1d",
        timeFilter: offFilter(),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 0.5,
          stopLossMode: "atr",
          stopLossAtrMultiple: 3,
          takeProfitMode: "atr",
          takeProfitAtrMultiple: 6,
          trailingMode: "atr",
          trailingAtrMultiple: 2.5,
          maxBarsInTrade: null,
        },
      });
    case "trendFollowing":
      return withModel(emaCrossStrategy, id, {
        timeframe: "4h",
        timeFilter: offFilter(),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 1,
          stopLossMode: "atr",
          stopLossAtrMultiple: 2.5,
          takeProfitMode: "atr",
          takeProfitAtrMultiple: 5,
          trailingMode: "atr",
          trailingAtrMultiple: 2,
          maxBarsInTrade: null,
        },
      });
    case "grid":
      return withModel(rsiMeanReversionStrategy, id, {
        timeframe: "15m",
        timeFilter: offFilter(),
        risk: {
          sizingMode: "riskPct",
          riskPerTradePct: 0.5,
          stopLossMode: "percent",
          stopLossPct: 2,
          takeProfitMode: "percent",
          takeProfitPct: 2,
          trailingMode: "none",
          maxBarsInTrade: 20,
        },
      });
    case "arbitrage":
    case "martingale":
      return null;
  }
}

/**
 * Aplica solo los ajustes no destructivos del modelo: temporalidad, riesgo y
 * horario. No toca los indicadores ni las condiciones que haya escrito el
 * usuario. Para reemplazar las reglas está `loadModelTemplate`.
 */
export function applyModelSettings(
  strategy: Strategy,
  id: TradingModel,
): Strategy {
  const template = modelTemplate(id);
  if (!template) return { ...strategy, model: id };
  return {
    ...strategy,
    model: id,
    timeframe: template.timeframe,
    risk: { ...strategy.risk, ...template.risk },
    timeFilter: template.timeFilter,
  };
}

/**
 * Carga la plantilla completa del modelo. Conserva nombre, mercado, símbolo y
 * dirección del usuario; cambia reglas, temporalidad, riesgo y horario.
 */
export function loadModelTemplate(
  strategy: Strategy,
  id: TradingModel,
): Strategy | null {
  const template = modelTemplate(id);
  if (!template) return null;
  return {
    ...template,
    model: id,
    name: strategy.name,
    market: strategy.market,
    symbol: strategy.symbol,
    direction: strategy.direction,
  };
}
