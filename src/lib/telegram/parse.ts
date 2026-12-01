import { MARKET_UNIVERSE } from "@/lib/live/symbols";

/**
 * Lectura de una señal escrita.
 *
 * Se apoya en reglas para los formatos habituales (rápido y predecible) y
 * devuelve exactamente lo que ha entendido. La IA solo entra cuando las reglas
 * no llegan; nunca al revés.
 */
export type SignalAction = "open" | "close" | "modify" | "none";
export type SignalSide = "buy" | "sell" | "";

export interface ParsedSignal {
  action: SignalAction;
  symbol: string;
  side: SignalSide;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  confidence: number;
  reason: string;
}

const EMPTY: ParsedSignal = {
  action: "none",
  symbol: "",
  side: "",
  entry: null,
  sl: null,
  tp: null,
  confidence: 0,
  reason: "No parece una orden de trading.",
};

const KNOWN = new Set<string>([
  ...MARKET_UNIVERSE.map((market) => market.data.toUpperCase()),
  "BTCUSD",
  "ETHUSD",
  "XAUUSD",
  "XAGUSD",
  "UK100",
  "JP225",
]);

/** Nombres que la gente usa en lugar del ticker. */
const ALIASES: Record<string, string> = {
  GOLD: "XAUUSD",
  ORO: "XAUUSD",
  XAU: "XAUUSD",
  SILVER: "XAGUSD",
  PLATA: "XAGUSD",
  XAG: "XAGUSD",
  NASDAQ: "NAS100",
  NASDAQ100: "NAS100",
  NAS: "NAS100",
  US100: "NAS100",
  DAX: "GER40",
  DAX30: "GER40",
  DAX40: "GER40",
  GER30: "GER40",
  DOW: "US30",
  DOWJONES: "US30",
  DJI: "US30",
  SP500: "SPX500",
  SPX: "SPX500",
  US500: "SPX500",
  NIKKEI: "JP225",
  NIKKEI225: "JP225",
  FTSE: "UK100",
  FTSE100: "UK100",
  CAC: "FRA40",
  CAC40: "FRA40",
};

/** Divisas de cotización que cierran un par. */
const QUOTES = "USDT|USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD";
const PAIR_SEPARATOR_RE = new RegExp(
  `\\b([A-Z]{2,6})\\s*[/\\-_.]\\s*(${QUOTES})\\b`,
  "g",
);
const PAIR_RE = new RegExp(`^[A-Z]{2,6}(?:${QUOTES})$`);

/** Índices: US30, NAS100, GER40, FRA40, EU50, HK50, AUS200… */
const INDEX_RE =
  /^(?:US|NAS|GER|UK|JP|FRA|CAC|EU|HK|AUS|DE|ES|FTSE|SPX|DAX|NIKKEI)(?:[0-9]{2,3})$/;

/** Materias primas que no llevan divisa en el ticker. */
const COMMODITIES = new Set([
  "WTI",
  "BRENT",
  "USOIL",
  "UKOIL",
  "NGAS",
  "NATGAS",
  "COPPER",
  "COCOA",
  "COFFEE",
  "SUGAR",
  "WHEAT",
  "CORN",
]);

const BUY_RE = /\b(buy|long|largo|compra|comprar|compramos|compr\u00e9)\b/i;
const SELL_RE = /\b(sell|short|corto|venta|vender|vendemos)\b/i;
const CLOSE_RE = /\b(close|cerrar|cerramos|cierro|salir|salimos)\b/i;
const MODIFY_RE = /\b(mover|mueve|modificar|modifica|trailing|breakeven|be)\b/i;

const SL_RE =
  /\b(?:SL|S\.?L\.?|STOP(?:\s*LOSS)?)\s*[:=\-]?\s*([0-9]+(?:[.,][0-9]+)?)/i;
const TP_RE =
  /\b(?:TP|T\.?P\.?|TAKE\s*PROFIT|TARGET|OBJETIVO)\s*[:=\-]?\s*([0-9]+(?:[.,][0-9]+)?)/i;
const ENTRY_RE =
  /(?:@|ENTRY|ENTRADA|PRECIO)\s*[:=\-]?\s*([0-9]+(?:[.,][0-9]+)?)/i;
// «en 1.0850» o «en 2345»; pero no «en 5 minutos».
const ENTRY_ES_RE = /\b(?:en|at)\s+([0-9]+[.,][0-9]+|[0-9]{3,})/i;
// Rango de entrada en su propia línea: «3565.0-3568.0».
const ENTRY_RANGE_RE =
  /^[ \t]*([0-9]+(?:[.,][0-9]+)?)[ \t]*[-–][ \t]*([0-9]+(?:[.,][0-9]+)?)[ \t]*$/m;

function toNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

function extractSymbol(text: string): string {
  // «S&P 500» → SPX 500 y «US 30» → US30 antes de trocear.
  const upper = text
    .toUpperCase()
    .replace(/S\s*&\s*P/g, "SPX")
    .replace(
      /\b(US|NASDAQ|NAS|GER|DAX|SPX|UK|JP|FRA|CAC|EU|HK|AUS|FTSE)\s+(\d{2,3})\b/g,
      "$1$2",
    );
  // «XAU/USD», «XAU-USD», «EUR.USD» y «XAU_USD» son el mismo par.
  const joined = upper.replace(
    PAIR_SEPARATOR_RE,
    (_match: string, base: string, quote: string) => {
      const alias = ALIASES[base];
      if (alias && (quote === "USD" || quote === "USDT")) return alias;
      return `${base}${quote}`;
    },
  );
  // Los tickers pueden llevar números (US30, NAS100): se admiten, pero se
  // descartan los tokens que son solo cifras (precios, cantidades…).
  const tokens = (joined.match(/\b[A-Z0-9]{2,12}\b/g) ?? []).filter((token) =>
    /[A-Z]/.test(token),
  );

  for (const token of tokens) {
    const alias = ALIASES[token];
    if (alias) return alias;
  }
  for (const token of tokens) {
    if (KNOWN.has(token)) return token;
  }
  for (const token of tokens) {
    if (INDEX_RE.test(token)) return token;
  }
  for (const token of tokens) {
    if (COMMODITIES.has(token)) return token;
  }
  // Cualquier par con pinta de divisa o cripto (EURUSD, BTCUSDT, XAUUSD.a).
  for (const token of tokens) {
    if (PAIR_RE.test(token)) return token;
  }
  return "";
}

function confidenceFor(parsed: Omit<ParsedSignal, "confidence" | "reason">): number {
  let score = 0;
  if (parsed.symbol) score += 0.2;
  if (parsed.side) score += 0.2;
  if (parsed.entry !== null) score += 0.2;
  if (parsed.sl !== null) score += 0.2;
  if (parsed.tp !== null) score += 0.1;
  if (parsed.action === "open" && parsed.symbol && parsed.side) score += 0.1;
  // Las reglas nunca dan certeza absoluta: 95 % es el techo.
  return Math.min(0.95, Math.round(score * 100) / 100);
}

/** Comprueba que stop y objetivo están en el lado correcto. */
export function validatePrices(parsed: ParsedSignal): string {
  if (parsed.action !== "open" || parsed.entry === null) return "";

  if (parsed.side === "buy") {
    if (parsed.sl !== null && parsed.sl >= parsed.entry) {
      return "El stop está por encima de la entrada en una compra.";
    }
    if (parsed.tp !== null && parsed.tp <= parsed.entry) {
      return "El objetivo está por debajo de la entrada en una compra.";
    }
  }
  if (parsed.side === "sell") {
    if (parsed.sl !== null && parsed.sl <= parsed.entry) {
      return "El stop está por debajo de la entrada en una venta.";
    }
    if (parsed.tp !== null && parsed.tp >= parsed.entry) {
      return "El objetivo está por encima de la entrada en una venta.";
    }
  }
  return "";
}

export function parseSignalText(raw: string): ParsedSignal {
  const text = raw.trim();
  if (text.length === 0) return EMPTY;

  const symbol = extractSymbol(text);
  const close = CLOSE_RE.test(text);
  const modify = !close && MODIFY_RE.test(text);
  const buy = BUY_RE.test(text);
  const sell = !buy && SELL_RE.test(text);

  if (close) {
    // «cerrar oro» / «cerrar todo»
    const action: SignalAction = "close";
    const parsed: ParsedSignal = {
      action,
      symbol,
      side: "",
      entry: null,
      sl: null,
      tp: null,
      confidence: symbol ? 0.95 : 0.8,
      reason: symbol
        ? `Cierre de ${symbol}.`
        : "Cierre de todo lo abierto por el bot.",
    };
    return parsed;
  }

  if (modify) {
    return {
      action: "modify",
      symbol,
      side: "",
      entry: null,
      sl: toNumber(text.match(SL_RE)?.[1]),
      tp: toNumber(text.match(TP_RE)?.[1]),
      confidence: symbol ? 0.7 : 0.4,
      reason: symbol ? `Ajuste de ${symbol}.` : "Ajuste sin símbolo claro.",
    };
  }

  if (!symbol || (!buy && !sell)) {
    return { ...EMPTY, symbol, reason: !symbol ? "No se reconoce el símbolo." : "No se reconoce si es compra o venta." };
  }

  const entryRange = text.match(ENTRY_RANGE_RE);
  const rangeLow = toNumber(entryRange?.[1]);
  const rangeHigh = toNumber(entryRange?.[2]);
  const entry =
    toNumber(text.match(ENTRY_RE)?.[1]) ??
    toNumber(text.match(ENTRY_ES_RE)?.[1]) ??
    (rangeLow !== null && rangeHigh !== null
      ? Math.round(((rangeLow + rangeHigh) / 2) * 100000) / 100000
      : null);
  const sl = toNumber(text.match(SL_RE)?.[1]);
  const tp = toNumber(text.match(TP_RE)?.[1]);

  const parsed: ParsedSignal = {
    action: "open",
    symbol,
    side: buy ? "buy" : "sell",
    entry,
    sl,
    tp,
    confidence: 0,
    reason: "",
  };
  parsed.confidence = confidenceFor(parsed);

  const problem = validatePrices(parsed);
  if (problem) {
    parsed.reason = problem;
    parsed.confidence = Math.min(parsed.confidence, 0.4);
  } else {
    parsed.reason = `Orden ${parsed.side === "buy" ? "de compra" : "de venta"} de ${symbol}.`;
  }

  return parsed;
}

/** Normaliza lo que devuelve la IA y aplica las mismas comprobaciones. */
export function parseAiSignal(value: unknown): ParsedSignal | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;

  const action =
    raw.action === "open" || raw.action === "close" || raw.action === "modify"
      ? raw.action
      : "none";
  if (action === "none") return null;

  const side = raw.side === "buy" || raw.side === "sell" ? raw.side : "";
  const symbol =
    typeof raw.symbol === "string" ? raw.symbol.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";

  const number = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;

  const confidence = (() => {
    if (typeof raw.confidence === "number") {
      return Math.min(1, Math.max(0, raw.confidence));
    }
    if (typeof raw.confidence === "string") {
      const text = raw.confidence.toLowerCase();
      if (text.includes("alta") || text.includes("high")) return 0.9;
      if (text.includes("media") || text.includes("medium")) return 0.6;
      if (text.includes("baja") || text.includes("low")) return 0.3;
      const numeric = Number(text.replace(",", "."));
      if (Number.isFinite(numeric)) return Math.min(1, Math.max(0, numeric));
    }
    return 0.5;
  })();

  const parsed: ParsedSignal = {
    action,
    symbol,
    side,
    entry: number(raw.entry),
    sl: number(raw.sl),
    tp: number(raw.tp),
    confidence,
    reason:
      typeof raw.reason === "string" && raw.reason.trim()
        ? raw.reason.trim().slice(0, 200)
        : "",
  };

  if (action === "open" && (!symbol || !side)) return null;

  const problem = validatePrices(parsed);
  if (problem) {
    parsed.reason = problem;
    parsed.confidence = Math.min(parsed.confidence, 0.4);
  }

  return parsed;
}
