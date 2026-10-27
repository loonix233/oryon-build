/**
 * Cliente del segundo puente: la cuenta origen, abierta con contraseña de
 * inversor. Solo expone lecturas; el puente rechaza cualquier orden.
 */

import type { BridgeAccount, BridgePosition } from "@/lib/live/bridge";

const BASE_URL = process.env.ORYON_SOURCE_URL ?? "http://127.0.0.1:8766";
const TOKEN =
  process.env.ORYON_SOURCE_TOKEN ?? process.env.ORYON_BRIDGE_TOKEN ?? "";
const TIMEOUT_MS = 8_000;

export class SourceBridgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceBridgeError";
  }
}

export interface SourceHealth {
  ok: boolean;
  version: string;
  mode: string;
  account: BridgeAccount | null;
  positions: number;
}

async function call<T>(path: string): Promise<T> {
  if (!TOKEN) {
    throw new SourceBridgeError(
      "Falta ORYON_BRIDGE_TOKEN en el entorno de Oryon.",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
    });
  } catch {
    throw new SourceBridgeError(
      "El puente de origen no responde. Arráncalo con npm run mt5:source.",
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok || !payload) {
    throw new SourceBridgeError(
      payload?.error ?? `El puente de origen respondió HTTP ${response.status}.`,
    );
  }

  return payload;
}

export async function sourceHealth(): Promise<SourceHealth> {
  return call<SourceHealth>("/health");
}

export async function sourceSnapshot(): Promise<{
  account: BridgeAccount;
  positions: BridgePosition[];
}> {
  const payload = await call<{
    ok: boolean;
    account: BridgeAccount | null;
    positions: BridgePosition[];
  }>("/account");

  if (!payload.account) {
    throw new SourceBridgeError("El puente de origen no tiene cuenta conectada.");
  }

  return { account: payload.account, positions: payload.positions };
}
