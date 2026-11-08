/**
 * Análisis de mercado.
 *
 * La IA interpreta indicadores ya calculados. Sin IA, hay un analista
 * determinista basado en reglas: tendencia, RSI, ATR y soporte/resistencia.
 * Nunca se inventan noticias ni catalizadores.
 */

import type { Indicators, MarketSnapshot } from "@/lib/office/markets";

export type MarketBias = "alcista" | "bajista" | "neutral";

export interface MarketLevels {
  entry: number | null;
  stop: number | null;
  target1: number | null;
  target2: number | null;
  riskReward: number | null;
}

export interface MarketAnalysis {
  bias: MarketBias;
  confidence: number;
  thesis: string;
  levels: MarketLevels;
  scenarios: Array<{ name: string; condition: string; target: string }>;
  risks: string[];
  catalysts: string[];
  invalidation: string;
  checklist: string[];
}

export function roundPrice(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const absolute = Math.abs(value);
  if (absolute >= 10_000) return Math.round(value * 100) / 100;
  if (absolute >= 100) return Math.round(value * 100) / 100;
  if (absolute >= 1) return Math.round(value * 10_000) / 10_000;
  return Math.round(value * 1_000_000) / 1_000_000;
}

function format(value: number | null, suffix = ""): string {
  if (value === null || !Number.isFinite(value)) return "n/d";
  return `${roundPrice(value)}${suffix}`;
}

function riskReward(entry: number, stop: number, target: number): number | null {
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  if (risk <= 0 || reward <= 0) return null;
  return Math.round((reward / risk) * 100) / 100;
}

/** Analista de reglas: mismo contrato que la respuesta de la IA. */
export function fallbackAnalysis(snapshot: MarketSnapshot): MarketAnalysis {
  const { indicators, price, display } = snapshot;
  const atr = indicators.atr14 ?? price * 0.015;
  const bias: MarketBias =
    indicators.trendScore >= 2 ? "alcista" : indicators.trendScore <= -2 ? "bajista" : "neutral";

  const rsi = indicators.rsi14;
  const rsiText = rsi === null ? "RSI no disponible" : `RSI(14) en ${rsi.toFixed(1)}`;
  const trendText = `tendencia ${indicators.trendLabel} (score ${indicators.trendScore}/3)`;

  let levels: MarketLevels = {
    entry: null,
    stop: null,
    target1: null,
    target2: null,
    riskReward: null,
  };

  if (bias === "alcista") {
    const entry = price;
    const stop = Math.min(indicators.support, price - 1.2 * atr);
    const target1 = Math.max(indicators.resistance, price + 1.5 * atr);
    const target2 = target1 + 1.5 * atr;
    levels = {
      entry: roundPrice(entry),
      stop: roundPrice(stop),
      target1: roundPrice(target1),
      target2: roundPrice(target2),
      riskReward: riskReward(entry, stop, target1),
    };
  } else if (bias === "bajista") {
    const entry = price;
    const stop = Math.max(indicators.resistance, price + 1.2 * atr);
    const target1 = Math.min(indicators.support, price - 1.5 * atr);
    const target2 = target1 - 1.5 * atr;
    levels = {
      entry: roundPrice(entry),
      stop: roundPrice(stop),
      target1: roundPrice(target1),
      target2: roundPrice(target2),
      riskReward: riskReward(entry, stop, target1),
    };
  }

  const confidence = Math.min(
    82,
    Math.max(
      35,
      45 +
        Math.abs(indicators.trendScore) * 8 +
        (rsi !== null && (rsi > 70 || rsi < 30) ? 5 : 0) -
        (indicators.volatilityPct > 8 ? 5 : 0),
    ),
  );

  const risks: string[] = [];
  if (rsi !== null && rsi >= 70) risks.push(`Sobrecompra: ${rsiText}, riesgo de agotamiento.`);
  if (rsi !== null && rsi <= 30) risks.push(`Sobreventa: ${rsiText}, posible rebote violento.`);
  if (indicators.atrPct !== null && indicators.atrPct > 3) {
    risks.push(`ATR ${indicators.atrPct.toFixed(2)} % del precio: stops ajustados saltan fácil.`);
  }
  if (indicators.volatilityPct > 8) {
    risks.push(`Volatilidad ${indicators.volatilityPct.toFixed(1)} % (24h): reduce tamaño.`);
  }
  risks.push("Datos de 1h: una vela no confirma nada; espera cierre y contexto de timeframe mayor.");
  risks.push("No hay noticias ni catalizadores verificados en este análisis.");

  return {
    bias,
    confidence: Math.round(confidence),
    thesis:
      `En ${display} el precio es ${format(price)} con ${trendText}. ` +
      `${rsiText} y ATR de ${format(indicators.atr14)} ` +
      `(SMA20 ${format(indicators.sma20)}, SMA50 ${format(indicators.sma50)}). ` +
      `Soporte reciente ${format(indicators.support)} y resistencia ${format(indicators.resistance)}.`,
    levels,
    scenarios: [
      {
        name: "Continuación",
        condition:
          bias === "bajista"
            ? `Cierre 1h por debajo de ${format(indicators.support)}`
            : `Cierre 1h por encima de ${format(indicators.resistance)}`,
        target:
          bias === "bajista"
            ? `Zona ${format(indicators.support - 1.5 * atr)} – ${format(indicators.support - 3 * atr)}`
            : `Zona ${format(indicators.resistance + 1.5 * atr)} – ${format(indicators.resistance + 3 * atr)}`,
      },
      {
        name: "Ruptura falsa",
        condition: `Precio perfora ${format(indicators.support)} o ${format(indicators.resistance)} y vuelve dentro`,
        target: "No operar: espera cierre y reintento. Evita perseguir la mecha.",
      },
      {
        name: "Rango",
        condition: `Precio se mantiene entre ${format(indicators.support)} y ${format(indicators.resistance)}`,
        target: "Operar solo los extremos con stop fuera del rango, o no operar.",
      },
    ],
    risks,
    catalysts: [
      snapshot.market === "crypto"
        ? "Revisa calendario macro y flujos de ETF antes de aumentar riesgo."
        : "Revisa próxima publicación de resultados y calendario macro antes de aumentar riesgo.",
      "Comprueba liquidez y spread en tu broker o exchange.",
    ],
    invalidation:
      bias === "bajista"
        ? `Un cierre 1h por encima de ${format(indicators.resistance)} invalida la tesis bajista.`
        : bias === "alcista"
          ? `Un cierre 1h por debajo de ${format(indicators.support)} invalida la tesis alcista.`
          : `Un cierre 1h fuera de ${format(indicators.support)} – ${format(indicators.resistance)} define dirección; dentro, no hay ventaja.`,
    checklist: [
      "Define riesgo máximo por operación (p. ej. 0,5–1 % del capital).",
      "Calcula el tamaño con la distancia real al stop, no con una cifra redonda.",
      "Confirma el sesgo en un timeframe mayor (4h/1D).",
      "Anota el motivo de entrada y la invalidación antes de ejecutar.",
    ],
  };
}

function coerceNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^0-9.\-]/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Valida y recorta la respuesta del modelo para que la UI nunca reciba basura. */
export function normalizeAnalysis(raw: unknown, snapshot: MarketSnapshot): MarketAnalysis {
  const fallback = fallbackAnalysis(snapshot);
  if (!raw || typeof raw !== "object") return fallback;
  const object = raw as Record<string, unknown>;

  const biasRaw = String(object.bias ?? "").toLowerCase();
  const bias: MarketBias =
    biasRaw.includes("baj") ? "bajista" : biasRaw.includes("alc") ? "alcista" : "neutral";

  const levelsRaw =
    object.levels && typeof object.levels === "object"
      ? (object.levels as Record<string, unknown>)
      : {};

  const entry = coerceNumber(levelsRaw.entry);
  const stop = coerceNumber(levelsRaw.stop);
  const target1 = coerceNumber(levelsRaw.target1);
  const target2 = coerceNumber(levelsRaw.target2);
  const rawRr = coerceNumber(levelsRaw.riskReward);
  const computedRr =
    entry !== null && stop !== null && target1 !== null
      ? riskReward(entry, stop, target1)
      : null;

  const asStringArray = (value: unknown, limit: number): string[] =>
    Array.isArray(value)
      ? value
          .map((item) => String(item).trim())
          .filter(Boolean)
          .slice(0, limit)
      : [];

  const scenarios = Array.isArray(object.scenarios)
    ? object.scenarios
        .slice(0, 5)
        .map((item) => {
          const scenario = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
          return {
            name: String(scenario.name ?? "Escenario").trim().slice(0, 60),
            condition: String(scenario.condition ?? "").trim().slice(0, 240),
            target: String(scenario.target ?? "").trim().slice(0, 240),
          };
        })
        .filter((scenario) => scenario.condition || scenario.target)
    : fallback.scenarios;

  const confidence = coerceNumber(object.confidence);

  return {
    bias,
    confidence:
      confidence === null ? fallback.confidence : Math.max(0, Math.min(100, Math.round(confidence))),
    thesis: String(object.thesis ?? "").trim().slice(0, 1200) || fallback.thesis,
    levels: {
      entry: entry === null ? null : roundPrice(entry),
      stop: stop === null ? null : roundPrice(stop),
      target1: target1 === null ? null : roundPrice(target1),
      target2: target2 === null ? null : roundPrice(target2),
      riskReward: rawRr ?? computedRr,
    },
    scenarios: scenarios.length ? scenarios : fallback.scenarios,
    risks: asStringArray(object.risks, 8).length ? asStringArray(object.risks, 8) : fallback.risks,
    catalysts: asStringArray(object.catalysts, 8).length
      ? asStringArray(object.catalysts, 8)
      : fallback.catalysts,
    invalidation:
      String(object.invalidation ?? "").trim().slice(0, 400) || fallback.invalidation,
    checklist: asStringArray(object.checklist, 10).length
      ? asStringArray(object.checklist, 10)
      : fallback.checklist,
  };
}

/** Resumen compacto de indicadores para el prompt (sin velas crudas). */
export function snapshotForPrompt(snapshot: MarketSnapshot): string {
  const i: Indicators = snapshot.indicators;
  return JSON.stringify(
    {
      symbol: snapshot.display,
      market: snapshot.market,
      price: snapshot.price,
      changePct24h: Number(snapshot.changePct.toFixed(2)),
      high24h: snapshot.high,
      low24h: snapshot.low,
      volume24h: snapshot.volume,
      timeframe: "1h",
      bars: snapshot.period.bars,
      periodHigh: snapshot.period.high,
      periodLow: snapshot.period.low,
      indicators: {
        sma20: i.sma20,
        sma50: i.sma50,
        ema12: i.ema12,
        ema26: i.ema26,
        rsi14: i.rsi14,
        macd: i.macd,
        atr14: i.atr14,
        atrPct: i.atrPct,
        bollinger: i.bb,
        support: i.support,
        resistance: i.resistance,
        trendScore: i.trendScore,
        trendLabel: i.trendLabel,
        volatilityPct: i.volatilityPct,
      },
    },
    null,
    2,
  );
}
