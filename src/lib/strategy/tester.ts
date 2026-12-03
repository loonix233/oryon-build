import type { Strategy } from "@/lib/strategy/schema";

/**
 * Pruebas de estrategias en el Strategy Tester de MetaTrader 5.
 *
 * La web encola la prueba con la definición congelada; el PC escribe el EA,
 * lo compila y lo ejecuta en un terminal portátil. El informe HTML que genera
 * MT5 se convierte aquí en métricas tipadas para poder enseñarlas en la web.
 *
 * Este módulo no toca el sistema de archivos: lo comparten la web (para crear
 * el trabajo) y el ejecutor del PC (para interpretar el informe).
 */

/** Códigos de periodo del Strategy Tester (ENUM_TIMEFRAMES). */
export const TESTER_TIMEFRAME_CODE: Record<Strategy["timeframe"], number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "1h": 16385,
  "4h": 16388,
  "1d": 16408,
};

/** Modelos de simulación del Strategy Tester. */
export const TESTER_MODELS = {
  ticks: 0,
  ohlc1m: 1,
  open: 2,
  ohlcM1: 3,
  realTicks: 4,
} as const;

export type TesterModel = keyof typeof TESTER_MODELS;

export const TESTER_MODEL_LABEL: Record<TesterModel, string> = {
  ticks: "Cada tick",
  ohlc1m: "OHLC de 1 minuto",
  open: "Solo apertura",
  ohlcM1: "OHLC de M1",
  realTicks: "Ticks reales",
};

export const TESTER_TIMEFRAMES: Strategy["timeframe"][] = [
  "1m",
  "5m",
  "15m",
  "1h",
  "4h",
  "1d",
];

/**
 * Periodo tal y como lo espera el .ini del Strategy Tester de MT5.
 *
 * MT5 usa M1, M5, M15, M30, H1, H4, D1… No vale con poner "5M" o "1H":
 * si el valor no es exacto, el terminal ignora el periodo y prueba con otro.
 */
export const TESTER_PERIOD: Record<Strategy["timeframe"], string> = {
  "1m": "M1",
  "5m": "M5",
  "15m": "M15",
  "1h": "H1",
  "4h": "H4",
  "1d": "D1",
};

export interface TesterParams {
  /** Símbolo del bróker, por ejemplo EURUSD o XAUUSD. */
  symbol: string;
  timeframe: Strategy["timeframe"];
  /** Fecha inicial en formato YYYY-MM-DD. */
  fromDate: string;
  /** Fecha final en formato YYYY-MM-DD. */
  toDate: string;
  model: TesterModel;
  deposit: number;
  currency: string;
  leverage: number;
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Parámetros razonables para probar una estrategia recién guardada. */
export function defaultTesterParams(
  strategy: Strategy,
  now: Date = new Date(),
): TesterParams {
  const to = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const months =
    strategy.timeframe === "1m" || strategy.timeframe === "5m" ? 2 : 6;
  const from = new Date(to);
  from.setUTCMonth(from.getUTCMonth() - months);

  return {
    symbol: strategy.symbol.toUpperCase().slice(0, 32),
    timeframe: strategy.timeframe,
    fromDate: isoDate(from),
    toDate: isoDate(to),
    model: "ohlc1m",
    deposit: 10_000,
    currency: "USD",
    leverage: 100,
  };
}

function cleanSymbol(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9._#-]/g, "")
    .slice(0, 32);
}

function cleanDate(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const time = Date.parse(`${value}T00:00:00Z`);
    if (Number.isFinite(time)) return value;
  }
  return fallback;
}

function cleanNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(",", "."))
        : NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/**
 * Normaliza lo que llega del navegador o de la base. Si algo no encaja se usa
 * el valor por defecto de la estrategia, nunca se lanza.
 */
export function normalizeTesterParams(
  value: unknown,
  strategy: Strategy,
): TesterParams {
  const fallback = defaultTesterParams(strategy);
  const raw =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const timeframe = TESTER_TIMEFRAMES.includes(
    raw.timeframe as Strategy["timeframe"],
  )
    ? (raw.timeframe as Strategy["timeframe"])
    : fallback.timeframe;

  const model = Object.keys(TESTER_MODELS).includes(String(raw.model))
    ? (raw.model as TesterModel)
    : fallback.model;

  const fromDate = cleanDate(raw.fromDate, fallback.fromDate);
  const toDate = cleanDate(raw.toDate, fallback.toDate);
  const ordered =
    Date.parse(`${fromDate}T00:00:00Z`) <= Date.parse(`${toDate}T00:00:00Z`)
      ? { fromDate, toDate }
      : { fromDate: toDate, toDate: fromDate };

  return {
    symbol: cleanSymbol(raw.symbol) || fallback.symbol,
    timeframe,
    ...ordered,
    model,
    deposit: Math.round(cleanNumber(raw.deposit, fallback.deposit, 100, 10_000_000)),
    currency:
      typeof raw.currency === "string" && /^[A-Za-z]{3}$/.test(raw.currency)
        ? raw.currency.toUpperCase()
        : fallback.currency,
    leverage: Math.round(cleanNumber(raw.leverage, fallback.leverage, 1, 1_000)),
  };
}

export interface TesterReport {
  /** Cuenta y build que aparecen en la cabecera del informe. */
  account: string;
  expert: string;
  symbol: string;
  timeframe: string;
  fromDate: string | null;
  toDate: string | null;
  currency: string;
  initialDeposit: number;
  netProfit: number;
  netProfitPct: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  expectedPayoff: number;
  recoveryFactor: number;
  sharpeRatio: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  totalTrades: number;
  profitableTrades: number;
  winRatePct: number;
  historyQuality: number;
  bars: number;
  ticks: number;
  /** Etiquetas originales por si MT5 añade o cambia alguna. */
  raw: Record<string, string>;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&aacute;/gi, "á")
    .replace(/&eacute;/gi, "é")
    .replace(/&iacute;/gi, "í")
    .replace(/&oacute;/gi, "ó")
    .replace(/&uacute;/gi, "ú")
    .replace(/&ntilde;/gi, "ñ")
    .replace(/&uuml;/gi, "ü")
    .replace(/&Aacute;/gi, "Á")
    .replace(/&Eacute;/gi, "É")
    .replace(/&Iacute;/gi, "Í")
    .replace(/&Oacute;/gi, "Ó")
    .replace(/&Uacute;/gi, "Ú")
    .replace(/&Ntilde;/gi, "Ñ");
}

function cellText(value: string): string {
  return decodeEntities(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeLabel(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Convierte «10 000.00», «2.74%» o «1 (33.33%)» en números. */
export function parseReportNumber(value: string | undefined): number {
  if (!value) return 0;
  const cleaned = value.replace(/[\s\u00a0]/g, "").replace(/,/g, ".");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function parseParenNumber(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.match(/\(([^)]+)\)/);
  return match ? parseReportNumber(match[1]) : null;
}

const ALIASES: Record<string, string[]> = {
  expert: ["experto", "expert"],
  symbol: ["simbolo", "symbol"],
  period: ["periodo", "period"],
  currency: ["divisa", "currency"],
  initialDeposit: ["deposito inicial", "initial deposit"],
  historyQuality: ["calidad del historial", "history quality"],
  bars: ["barras", "bars"],
  ticks: ["ticks"],
  netProfit: ["beneficio neto", "total net profit"],
  grossProfit: ["beneficio bruto", "gross profit"],
  grossLoss: ["perdidas brutas", "gross loss"],
  profitFactor: ["factor de beneficio", "profit factor"],
  expectedPayoff: ["beneficio esperado", "expected payoff"],
  recoveryFactor: ["factor de recuperacion", "recovery factor"],
  sharpeRatio: ["ratio de sharpe", "sharpe ratio"],
  maxDrawdown: ["reduccion maxima del balance", "balance drawdown maximal"],
  maxDrawdownPct: [
    "reduccion relativa del balance",
    "balance drawdown relative",
  ],
  totalTrades: ["total de operaciones ejecutadas", "total trades"],
  profitableTrades: [
    "posiciones rentables del total",
    "profit trades of total",
  ],
};

function pick(
  pairs: Map<string, string>,
  key: keyof typeof ALIASES,
): string | undefined {
  for (const alias of ALIASES[key]) {
    const value = pairs.get(alias);
    if (value !== undefined) return value;
  }
  return undefined;
}

function parsePeriod(value: string | undefined): {
  timeframe: string;
  fromDate: string | null;
  toDate: string | null;
} {
  if (!value) return { timeframe: "", fromDate: null, toDate: null };
  const match = value.match(/^(\S+)\s*\(([^)]+)\)/);
  const timeframe = match ? match[1] : value.split(/\s+/)[0] ?? "";
  const dates = match
    ? match[2].split(/\s*-\s*/).map((part) => part.trim())
    : [];

  const toIso = (part: string | undefined): string | null => {
    if (!part) return null;
    const date = part.match(/^(\d{4})[.-](\d{2})[.-](\d{2})$/);
    return date ? `${date[1]}-${date[2]}-${date[3]}` : null;
  };

  return {
    timeframe,
    fromDate: toIso(dates[0]),
    toDate: toIso(dates[1]),
  };
}

/**
 * Lee el informe HTML de MT5. Los informes están en el idioma del terminal,
 * así que se aceptan las etiquetas en español y en inglés.
 */
export function parseTesterReport(html: string): TesterReport {
  const cells = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((match) =>
    cellText(match[1]),
  );

  const pairs = new Map<string, string>();
  for (let index = 0; index < cells.length - 1; index += 1) {
    const label = cells[index];
    if (!label.endsWith(":")) continue;
    const value = cells[index + 1];
    if (!value || value.endsWith(":")) continue;
    const key = normalizeLabel(label.replace(/:$/, ""));
    if (key && !pairs.has(key)) pairs.set(key, value);
  }

  const raw: Record<string, string> = {};
  for (const [key, value] of pairs) raw[key] = value;

  const title = html.match(
    /<div style="font: 10pt Tahoma"><b>([^<]+)<\/b>/i,
  )?.[1];
  const account = title ? cellText(title) : "";

  const period = parsePeriod(pick(pairs, "period"));
  const initialDeposit = parseReportNumber(pick(pairs, "initialDeposit"));
  const netProfit = parseReportNumber(pick(pairs, "netProfit"));
  const maxDrawdownValue = pick(pairs, "maxDrawdown");
  const maxDrawdownRelative = pick(pairs, "maxDrawdownPct");
  const profitableValue = pick(pairs, "profitableTrades");

  const netProfitPct =
    initialDeposit > 0 ? (netProfit / initialDeposit) * 100 : 0;
  const maxDrawdownPct =
    parseParenNumber(maxDrawdownValue) ??
    parseReportNumber(maxDrawdownRelative);
  const profitableTrades = Math.round(parseReportNumber(profitableValue));
  const winRatePct =
    parseParenNumber(profitableValue) ??
    (profitableTrades > 0
      ? (profitableTrades / Math.max(1, parseReportNumber(pick(pairs, "totalTrades")))) * 100
      : 0);

  return {
    account,
    expert: pick(pairs, "expert") ?? "",
    symbol: pick(pairs, "symbol") ?? "",
    timeframe: period.timeframe,
    fromDate: period.fromDate,
    toDate: period.toDate,
    currency: pick(pairs, "currency") ?? "",
    initialDeposit,
    netProfit,
    netProfitPct,
    grossProfit: parseReportNumber(pick(pairs, "grossProfit")),
    grossLoss: parseReportNumber(pick(pairs, "grossLoss")),
    profitFactor: parseReportNumber(pick(pairs, "profitFactor")),
    expectedPayoff: parseReportNumber(pick(pairs, "expectedPayoff")),
    recoveryFactor: parseReportNumber(pick(pairs, "recoveryFactor")),
    sharpeRatio: parseReportNumber(pick(pairs, "sharpeRatio")),
    maxDrawdown: parseReportNumber(maxDrawdownValue),
    maxDrawdownPct,
    totalTrades: Math.round(parseReportNumber(pick(pairs, "totalTrades"))),
    profitableTrades,
    winRatePct,
    historyQuality: parseReportNumber(pick(pairs, "historyQuality")),
    bars: Math.round(parseReportNumber(pick(pairs, "bars"))),
    ticks: Math.round(parseReportNumber(pick(pairs, "ticks"))),
    raw,
  };
}

/** Texto corto para la UI: «3 operaciones · 33 % acierto». */
export function testerSummary(report: TesterReport): string {
  const trades = report.totalTrades;
  const tradeText = `${trades} ${trades === 1 ? "operación" : "operaciones"}`;
  if (trades === 0) return `Sin operaciones · ${report.symbol}`;
  return `${tradeText} · ${report.winRatePct.toFixed(0)} % acierto`;
}

/**
 * Valida el informe que llega del PC. El PC es de confianza, pero un JSON roto
 * no debe tumbar la web ni guardar métricas absurdas.
 */
export function coerceTesterReport(value: unknown): TesterReport | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;

  const text = (key: string, max = 200): string =>
    typeof raw[key] === "string" ? raw[key].slice(0, max) : "";
  const number = (key: string): number =>
    typeof raw[key] === "number" && Number.isFinite(raw[key]) ? raw[key] : 0;
  const date = (key: string): string | null => {
    const value = raw[key];
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value
      : null;
  };

  const symbol = text("symbol", 40);
  if (!symbol) return null;

  return {
    account: text("account"),
    expert: text("expert"),
    symbol,
    timeframe: text("timeframe", 10),
    fromDate: date("fromDate"),
    toDate: date("toDate"),
    currency: text("currency", 10),
    initialDeposit: number("initialDeposit"),
    netProfit: number("netProfit"),
    netProfitPct: number("netProfitPct"),
    grossProfit: number("grossProfit"),
    grossLoss: number("grossLoss"),
    profitFactor: number("profitFactor"),
    expectedPayoff: number("expectedPayoff"),
    recoveryFactor: number("recoveryFactor"),
    sharpeRatio: number("sharpeRatio"),
    maxDrawdown: number("maxDrawdown"),
    maxDrawdownPct: number("maxDrawdownPct"),
    totalTrades: Math.max(0, Math.round(number("totalTrades"))),
    profitableTrades: Math.max(0, Math.round(number("profitableTrades"))),
    winRatePct: number("winRatePct"),
    historyQuality: number("historyQuality"),
    bars: Math.max(0, Math.round(number("bars"))),
    ticks: Math.max(0, Math.round(number("ticks"))),
    raw: {},
  };
}

