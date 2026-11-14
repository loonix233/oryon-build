import { prisma } from "@/lib/db";

export type ComponentStatus =
  | "operational"
  | "degraded"
  | "down"
  | "local";

export interface ServiceComponent {
  id: string;
  name: string;
  status: ComponentStatus;
  detail: string;
  latencyMs: number | null;
}

export interface ServiceStatus {
  overall: ComponentStatus;
  checkedAt: string;
  durationMs: number;
  components: ServiceComponent[];
}

async function checkDatabase(): Promise<ServiceComponent> {
  const started = performance.now();
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    return {
      id: "database",
      name: "Base de datos",
      status: "operational",
      detail: "Consultas respondiendo con normalidad.",
      latencyMs: Math.round(performance.now() - started),
    };
  } catch {
    return {
      id: "database",
      name: "Base de datos",
      status: "down",
      detail: "No se pudo consultar la base de datos.",
      latencyMs: Math.round(performance.now() - started),
    };
  }
}

async function ping(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(2_500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function checkMarketData(): Promise<ServiceComponent> {
  const started = performance.now();
  const [binance, coinbase, kraken, yahoo] = await Promise.all([
    ping("https://api.binance.com/api/v3/ping"),
    ping("https://api.exchange.coinbase.com/products/BTC-USD/stats"),
    ping("https://api.kraken.com/0/public/Time"),
    ping(
      "https://query1.finance.yahoo.com/v8/finance/chart/EURUSD=X?range=1d&interval=1d",
    ),
  ]);
  const latency = Math.round(performance.now() - started);
  const ok = binance || coinbase || kraken || yahoo;
  return {
    id: "market-data",
    name: "Proveedores de datos",
    status: ok ? "operational" : "degraded",
    detail: [
      `Binance: ${binance ? "responde" : "sin respuesta"}`,
      `Coinbase: ${coinbase ? "responde" : "sin respuesta"}`,
      `Kraken: ${kraken ? "responde" : "sin respuesta"}`,
      `Yahoo Finance: ${yahoo ? "responde" : "sin respuesta"}`,
    ].join(" · "),
    latencyMs: latency,
  };
}

const CACHE_MS = 60_000;
let cached: { at: number; status: ServiceStatus } | null = null;

export async function getServiceStatus(): Promise<ServiceStatus> {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.status;

  const started = performance.now();
  const [database, marketData] = await Promise.all([
    checkDatabase(),
    checkMarketData(),
  ]);

  const components: ServiceComponent[] = [
    {
      id: "web",
      name: "Aplicación web",
      status: "operational",
      detail: "Esta página se ha servido correctamente.",
      latencyMs: null,
    },
    database,
    marketData,
    {
      id: "execution",
      name: "Ejecución local / MT5",
      status: "local",
      detail:
        "Corre en tu PC, no en este servidor. El estado del runner se ve en Piloto.",
      latencyMs: null,
    },
  ];

  const overall: ComponentStatus = components.some(
    (component) => component.status === "down",
  )
    ? "down"
    : components.some((component) => component.status === "degraded")
      ? "degraded"
      : "operational";

  const status: ServiceStatus = {
    overall,
    checkedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    components,
  };
  cached = { at: Date.now(), status };
  return status;
}
