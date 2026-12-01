/**
 * Cliente del puente local de MetaTrader 5.
 *
 * El puente es un proceso Python que habla con el terminal. Oryon nunca
 * conecta con el bróker directamente: solo con 127.0.0.1 y con token.
 */

const BASE_URL = process.env.ORYON_BRIDGE_URL ?? "http://127.0.0.1:8765";
const TOKEN = process.env.ORYON_BRIDGE_TOKEN ?? "";
const TIMEOUT_MS = 10_000;

export class BridgeError extends Error {
  readonly code: string;
  readonly detail: unknown;

  constructor(code: string, detail?: unknown) {
    super(code);
    this.name = "BridgeError";
    this.code = code;
    this.detail = detail;
  }
}

export interface BridgeTerminal {
  connected: boolean;
  trade_allowed: boolean;
  build: number;
  path: string;
  data_path: string;
  language: string;
}

export interface BridgeAccount {
  login: number;
  server: string;
  name: string;
  currency: string;
  balance: number;
  equity: number;
  margin: number;
  margin_free: number;
  leverage: number;
  /** 0 demo, 1 concurso, 2 real. */
  trade_mode: number;
  trade_allowed: boolean;
  trade_expert: boolean;
}

export interface BridgeSymbol {
  name: string;
  description: string;
  path: string;
  trade_mode: number;
  volume_min: number;
  volume_step: number;
  volume_max: number;
  contract_size: number;
  digits: number;
  spread: number;
  /** Tamaño del punto y distancia mínima de stop/objetivo que exige el bróker. */
  point?: number;
  trade_stops_level?: number;
}

export interface BridgeTick {
  bid: number;
  ask: number;
  last: number;
  time: number;
}

export interface BridgePosition {
  ticket: number;
  symbol: string;
  type: number;
  volume: number;
  price_open: number;
  sl: number;
  tp: number;
  profit: number;
  magic: number;
  time: number;
  comment: string;
}

export interface BridgeHealth {
  ok: boolean;
  version: string;
  dryRun: boolean;
  terminal: BridgeTerminal;
  account: BridgeAccount;
  positions: number;
}

export interface BridgeLoginRequest {
  login: number;
  password: string;
  server: string;
}

export interface BridgeLoginResult {
  ok: boolean;
  account: BridgeAccount;
  terminal: BridgeTerminal;
}

export interface BridgeOrderRequest {
  symbol: string;
  side: "buy" | "sell";
  volume: number;
  sl?: number | null;
  tp?: number | null;
  magic: number;
  comment?: string;
  deviation?: number;
  dryRun?: boolean;
}

export interface BridgeOrderResult {
  ok: boolean;
  dryRun: boolean;
  retcode: number;
  comment: string;
  ticket: string;
  price: number;
  volume: number;
  position: BridgePosition | null;
  check?: Record<string, unknown>;
  result?: Record<string, unknown>;
}

export interface BridgeDeal {
  ticket: number;
  order: number;
  position_id: number;
  time: number;
  type: number;
  entry: number;
  symbol: string;
  volume: number;
  price: number;
  profit: number;
  commission: number;
  swap: number;
  comment: string;
  magic: number;
}

/**
 * El puente habla con MetaTrader 5, que no es seguro entre hilos. Aunque el
 * servidor Python acepta peticiones en paralelo, todas acaban llamando a la
 * misma API de MT5. Con el piloto abierto hay varios despliegues pidiendo a la
 * vez; los serializamos aquí para que ninguna petición se quede esperando y
 * acabe en un error de conexión.
 */
const globalForBridge = globalThis as unknown as {
  __oryonBridgeQueue?: Promise<unknown>;
};

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalForBridge.__oryonBridgeQueue ?? Promise.resolve();
  const next = previous.then(task, task);
  // La cola no debe romperse si una petición falla.
  globalForBridge.__oryonBridgeQueue = next.catch(() => undefined);
  return next;
}

function describeFetchError(error: unknown): string {
  const cause = error as { name?: string; cause?: { code?: string } };
  const code = cause?.cause?.code ?? cause?.name ?? "";
  if (code === "TimeoutError" || code === "UND_ERR_CONNECT_TIMEOUT") {
    return "El puente de MT5 no respondió a tiempo. Puede estar ocupado o colgado.";
  }
  if (code === "ECONNREFUSED") {
    return "El puente de MT5 no está escuchando. Reinicia Oryon para relanzarlo.";
  }
  return "No se pudo contactar con el puente de MT5. ¿Está arrancado?";
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  // Una ráfaga de peticiones puede coincidir con el arranque del puente o con
  // su backlog lleno. Se reintenta un par de veces antes de dar error.
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await serialize(() => callOnce<T>(path, init));
    } catch (error) {
      lastError = error;
      if (attempt === 2 || !isConnectionRefused(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  throw lastError;
}

/** ¿El fallo es un «no hay nadie escuchando» (transitorio al arrancar)? */
function isConnectionRefused(error: unknown): boolean {
  const value = error as {
    message?: string;
    cause?: { code?: string; cause?: { code?: string } };
  };
  const code = value?.cause?.cause?.code ?? value?.cause?.code;
  return code === "ECONNREFUSED" || /no está escuchando/i.test(value?.message ?? "");
}

async function callOnce<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!TOKEN) {
    throw new BridgeError(
      "Falta ORYON_BRIDGE_TOKEN en el entorno de Oryon.",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    throw new BridgeError(describeFetchError(error), error);
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok || !payload) {
    throw new BridgeError(
      payload?.error ?? `El puente respondió HTTP ${response.status}.`,
      payload,
    );
  }

  return payload;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return call<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export function bridgeHealth(): Promise<BridgeHealth> {
  return call<BridgeHealth>("/health");
}

export function bridgeAccount(): Promise<{
  ok: boolean;
  account: BridgeAccount;
  positions: BridgePosition[];
}> {
  return call("/account");
}

export function bridgeLogin(
  request: BridgeLoginRequest,
): Promise<BridgeLoginResult> {
  return post("/login", request);
}

export function bridgeSymbol(name: string): Promise<{
  ok: boolean;
  symbol: BridgeSymbol;
  tick: BridgeTick | null;
}> {
  return call(`/symbol?name=${encodeURIComponent(name)}`);
}

export function bridgeSymbols(
  query: string,
  limit = 20,
): Promise<{ ok: boolean; symbols: BridgeSymbol[] }> {
  return call(
    `/symbols?q=${encodeURIComponent(query)}&limit=${encodeURIComponent(
      String(limit),
    )}`,
  );
}

export function bridgePositions(params: {
  magic?: number;
  symbol?: string;
}): Promise<{ ok: boolean; positions: BridgePosition[] }> {
  const query = new URLSearchParams();
  if (params.magic !== undefined) query.set("magic", String(params.magic));
  if (params.symbol) query.set("symbol", params.symbol);
  return call(`/positions?${query.toString()}`);
}

export function bridgeOrder(
  request: BridgeOrderRequest,
): Promise<BridgeOrderResult> {
  return post("/order", request);
}

export function bridgeClose(request: {
  ticket?: string | number;
  symbol?: string;
  magic?: number;
}): Promise<{
  ok: boolean;
  closed: Array<{
    ok: boolean;
    ticket: string;
    profit: number;
    retcode: number;
    comment: string;
    price: number;
  }>;
}> {
  return post("/close", request);
}

export function bridgeModify(request: {
  ticket: number;
  sl?: number | null;
  tp?: number | null;
}): Promise<{ ok: boolean; retcode: number; comment: string }> {
  return post("/modify", request);
}

export function bridgeDeals(params: {
  magic?: number;
  since?: number;
  limit?: number;
}): Promise<{ ok: boolean; deals: BridgeDeal[] }> {
  const query = new URLSearchParams();
  if (params.magic !== undefined) query.set("magic", String(params.magic));
  if (params.since !== undefined) query.set("since", String(params.since));
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  return call(`/deals?${query.toString()}`);
}

export function bridgePending(request: {
  symbol: string;
  side: "buy" | "sell";
  price: number;
  volume: number;
  magic?: number;
  comment?: string;
}): Promise<{
  ok: boolean;
  retcode: number;
  comment: string;
  order: number;
}> {
  return post("/pending", request);
}

export function bridgeCancel(order: number): Promise<{
  ok: boolean;
  retcode: number;
  comment: string;
}> {
  return post("/cancel", { order });
}
