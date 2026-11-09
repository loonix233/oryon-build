import { createHmac } from "node:crypto";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/ai/secrets";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

export interface IntegrationTestResult {
  ok: boolean;
  status: "connected" | "configured" | "error";
  message: string;
}

function configOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

async function testBinance(
  apiKey: string,
  apiSecret: string,
  testnet: boolean,
): Promise<IntegrationTestResult> {
  const base = testnet
    ? "https://testnet.binance.vision"
    : "https://api.binance.com";
  const query = `timestamp=${Date.now()}&recvWindow=5000`;
  const signature = createHmac("sha256", apiSecret)
    .update(query)
    .digest("hex");
  const response = await fetch(
    `${base}/api/v3/account?${query}&signature=${signature}`,
    {
      headers: { "X-MBX-APIKEY": apiKey },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    },
  );
  const payload = (await response.json().catch(() => null)) as
    | { code?: number; msg?: string; balances?: unknown[] }
    | null;
  if (!response.ok) {
    return {
      ok: false,
      status: "error",
      message: payload?.msg ?? `Binance respondió ${response.status}.`,
    };
  }
  return {
    ok: true,
    status: "connected",
    message: `Conexión de solo lectura correcta. ${payload?.balances?.length ?? 0} activos visibles.`,
  };
}

async function testBybit(
  apiKey: string,
  apiSecret: string,
  testnet: boolean,
): Promise<IntegrationTestResult> {
  const base = testnet
    ? "https://api-testnet.bybit.com"
    : "https://api.bybit.com";
  const timestamp = Date.now().toString();
  const recvWindow = "5000";
  const query = "accountType=UNIFIED";
  const signature = createHmac("sha256", apiSecret)
    .update(`${timestamp}${apiKey}${recvWindow}${query}`)
    .digest("hex");
  const response = await fetch(`${base}/v5/account/wallet-balance?${query}`, {
    headers: {
      "X-BAPI-API-KEY": apiKey,
      "X-BAPI-TIMESTAMP": timestamp,
      "X-BAPI-RECV-WINDOW": recvWindow,
      "X-BAPI-SIGN": signature,
    },
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { retCode?: number; retMsg?: string }
    | null;
  if (!response.ok || (payload?.retCode ?? 0) !== 0) {
    return {
      ok: false,
      status: "error",
      message:
        payload?.retMsg ?? `Bybit respondió ${response.status}.`,
    };
  }
  return {
    ok: true,
    status: "connected",
    message: "Conexión de solo lectura correcta.",
  };
}

export async function testIntegration(
  userId: string,
  integrationId: string,
): Promise<IntegrationTestResult> {
  await ensureTradingFeatureSchema();
  const row = await prisma.integration.findFirst({
    where: { id: integrationId, userId },
  });
  if (!row) {
    return { ok: false, status: "error", message: "La conexión no existe." };
  }

  const config = configOf(row.config);
  const testnet = config.testnet === true;

  try {
    let result: IntegrationTestResult;
    if (row.kind === "tradingview") {
      result = {
        ok: true,
        status: "configured",
        message:
          "El webhook está listo. TradingView no necesita prueba de conexión: envía una alerta de prueba.",
      };
    } else if (row.kind === "binance" || row.kind === "bybit") {
      const apiKey =
        typeof config.apiKey === "string" ? config.apiKey.trim() : "";
      const apiSecret = decryptSecret(row.secretEncrypted);
      if (!apiKey || !apiSecret) {
        result = {
          ok: false,
          status: "error",
          message: "Faltan la API key o el secreto.",
        };
      } else {
        result =
          row.kind === "binance"
            ? await testBinance(apiKey, apiSecret, testnet)
            : await testBybit(apiKey, apiSecret, testnet);
      }
    } else {
      result = {
        ok: true,
        status: "configured",
        message:
          "Configuración guardada. cTrader exige completar el flujo OAuth antes de leer la cuenta.",
      };
    }

    await prisma.integration.update({
      where: { id: row.id },
      data: {
        status: result.status,
        lastError: result.ok ? "" : result.message,
        lastCheckedAt: new Date(),
      },
    });
    return result;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error de conexión.";
    await prisma.integration.update({
      where: { id: row.id },
      data: { status: "error", lastError: message, lastCheckedAt: new Date() },
    });
    return { ok: false, status: "error", message };
  }
}
