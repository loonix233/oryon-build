/** Cliente HTTP de la oficina. Todo pasa por el proxy de Vite hacia Next. */

import type {
  ChatReply,
  ChatTaskContext,
  CompanyPayload,
  MarketAnalysisReply,
  MarketKind,
  MarketOverviewReply,
  ProjectKind,
  SprintReply,
} from "./types";

export class OfficeApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "request_failed", status = 0) {
    super(message);
    this.name = "OfficeApiError";
    this.code = code;
    this.status = status;
  }
}

interface FetchOptions {
  timeoutMs?: number;
}

async function officeFetch<T>(
  url: string,
  init: RequestInit = {},
  options: FetchOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 25_000);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });

    const payload = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string; code?: string }
      | null;

    if (!response.ok || !payload || payload.ok === false) {
      throw new OfficeApiError(
        payload?.error ?? `La petición falló (HTTP ${response.status}).`,
        payload?.code ?? "request_failed",
        response.status,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof OfficeApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new OfficeApiError(
        "La petición agotó el tiempo de espera. El modelo puede estar saturado; prueba otro.",
        "timeout",
      );
    }
    throw new OfficeApiError(
      "No se pudo contactar con el servidor de Oryon. Arranca `npm run dev` en la raíz (puerto 3000).",
      "network_error",
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export function fetchCompany(): Promise<CompanyPayload> {
  return officeFetch<CompanyPayload>("/api/office/company");
}

export function sendEmployeeMessage(input: {
  employeeId: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  model?: string;
  deliverable?: boolean;
  task?: ChatTaskContext;
}): Promise<ChatReply> {
  return officeFetch<ChatReply>(
    "/api/office/chat",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    { timeoutMs: 130_000 },
  );
}

export function planSprint(input: {
  brief: string;
  kind: ProjectKind;
  model?: string;
}): Promise<SprintReply> {
  return officeFetch<SprintReply>(
    "/api/office/sprint",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    { timeoutMs: 130_000 },
  );
}

export function fetchMarkets(
  market: MarketKind,
  symbols?: string[],
): Promise<MarketOverviewReply> {
  const params = new URLSearchParams({ market });
  if (symbols && symbols.length) params.set("symbols", symbols.join(","));
  return officeFetch<MarketOverviewReply>(`/api/office/markets?${params.toString()}`, {}, {
    timeoutMs: 30_000,
  });
}

export function analyzeMarket(input: {
  symbol: string;
  market: MarketKind;
  model?: string;
}): Promise<MarketAnalysisReply> {
  return officeFetch<MarketAnalysisReply>(
    "/api/office/markets/analysis",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    { timeoutMs: 90_000 },
  );
}
