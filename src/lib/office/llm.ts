/**
 * Cliente LLM de la oficina virtual.
 *
 * Es independiente del cliente de estrategias (`src/lib/ai/client.ts`) porque
 * aquí el modelo se elige por petición: cada empleado puede usar uno distinto.
 *
 * Configuración (en orden de prioridad):
 *   ORYON_OFFICE_BASE_URL / ORYON_OFFICE_API_KEY
 *   ORYON_AI_BASE_URL    / ORYON_AI_API_KEY
 *   OPENAI_BASE_URL      / OPENAI_API_KEY
 *
 * Cualquier pasarela compatible con `POST /chat/completions` sirve: OpenAI,
 * Azure OpenAI, OpenRouter, el proxy local de Copilot, Ollama o LM Studio.
 */

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface LlmSuccess {
  ok: true;
  text: string;
  model: string;
  usage?: { prompt?: number; completion?: number; total?: number };
}

export interface LlmFailure {
  ok: false;
  status: number;
  error: string;
  code?:
    | "not_configured"
    | "local_unreachable"
    | "model_not_found"
    | "auth"
    | "rate_limit"
    | "timeout"
    | "provider_error";
}

export type LlmResult = LlmSuccess | LlmFailure;

const RAW_BASE_URL =
  process.env.ORYON_OFFICE_BASE_URL ??
  process.env.ORYON_AI_BASE_URL ??
  process.env.OPENAI_BASE_URL ??
  "https://api.openai.com/v1";

const BASE_URL = RAW_BASE_URL.replace(/\/$/, "");

const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(BASE_URL);

const API_KEY =
  process.env.ORYON_OFFICE_API_KEY ??
  process.env.ORYON_AI_API_KEY ??
  process.env.OPENAI_API_KEY ??
  (IS_LOCAL ? "local" : "");

const DEFAULT_TIMEOUT_MS = Number(process.env.ORYON_OFFICE_TIMEOUT_MS ?? 70_000);

export function isLlmConfigured(): boolean {
  return API_KEY.trim().length > 0;
}

export function llmBaseUrlHost(): string {
  try {
    return new URL(BASE_URL).host;
  } catch {
    return BASE_URL;
  }
}

function pruneDetail(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

function mapProviderError(status: number, detail: string): LlmFailure {
  const clean = pruneDetail(detail);
  if (status === 401 || status === 403) {
    return {
      ok: false,
      status: 502,
      code: "auth",
      error: `El proveedor rechazó la clave de IA (HTTP ${status}). Revisa ORYON_OFFICE_API_KEY. ${clean}`,
    };
  }
  if (status === 404) {
    return {
      ok: false,
      status: 502,
      code: "model_not_found",
      error: `El modelo o la ruta no existe en la pasarela (HTTP 404). Cambia el modelo del empleado en la matriz de modelos. ${clean}`,
    };
  }
  if (status === 429) {
    return {
      ok: false,
      status: 429,
      code: "rate_limit",
      error: "El proveedor de IA está limitando peticiones. Espera unos segundos o cambia de modelo.",
    };
  }
  return {
    ok: false,
    status: 502,
    code: "provider_error",
    error: `El proveedor de IA respondió con error ${status}. ${clean}`,
  };
}

/**
 * Chat Completion no streaming. Se usa `max_tokens` solo si se pide, porque los
 * modelos de razonamiento tienen límites distintos.
 */
export async function chatCompletion(options: {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<LlmResult> {
  if (!isLlmConfigured()) {
    return {
      ok: false,
      status: 503,
      code: "not_configured",
      error: "No hay proveedor de IA configurado para la oficina.",
    };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const model = options.model.trim();
  const body: Record<string, unknown> = {
    model,
    messages: options.messages,
  };
  // Los modelos o-series solo admiten temperature por defecto.
  if (!/^o\d/i.test(model)) {
    body.temperature = options.temperature ?? 0.4;
  }
  if (options.maxTokens && options.maxTokens > 0) {
    const limit = Math.min(options.maxTokens, 8000);
    if (/^o\d/i.test(model)) {
      body.max_completion_tokens = limit;
    } else {
      body.max_tokens = limit;
    }
  }

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[office/llm] ${model} → HTTP ${response.status}: ${pruneDetail(detail)}`);
      return mapProviderError(response.status, detail);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const rawContent = payload.choices?.[0]?.message?.content;
    let text = "";
    if (typeof rawContent === "string") {
      text = rawContent;
    } else if (Array.isArray(rawContent)) {
      text = rawContent
        .map((part) =>
          part && typeof part === "object" && "text" in part
            ? String((part as { text?: unknown }).text ?? "")
            : "",
        )
        .join("");
    }

    if (!text.trim()) {
      return {
        ok: false,
        status: 502,
        code: "provider_error",
        error: "El proveedor devolvió una respuesta vacía.",
      };
    }

    return {
      ok: true,
      text: text.trim(),
      model,
      usage: payload.usage
        ? {
            prompt: payload.usage.prompt_tokens,
            completion: payload.usage.completion_tokens,
            total: payload.usage.total_tokens,
          }
        : undefined,
    };
  } catch (error) {
    if (timedOut) {
      return {
        ok: false,
        status: 504,
        code: "timeout",
        error: `El modelo ${model} tardó más de ${Math.round(timeoutMs / 1000)} s en responder.`,
      };
    }
    console.error("[office/llm] error de red:", error);
    return {
      ok: false,
      status: 502,
      code: IS_LOCAL ? "local_unreachable" : "provider_error",
      error: IS_LOCAL
        ? `No se pudo conectar con la pasarela local en ${BASE_URL}. ¿Está arrancada? Prueba \`npm run ai:proxy\` o Ollama.`
        : "No se pudo contactar con el proveedor de IA.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Extrae el primer objeto JSON de una respuesta con o sin fences. */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("La respuesta no contiene un objeto JSON.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function requestJson<T>(options: {
  model: string;
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ ok: true; data: T; model: string } | LlmFailure> {
  const result = await chatCompletion({
    model: options.model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
    temperature: options.temperature ?? 0.2,
    maxTokens: options.maxTokens,
  });

  if (!result.ok) return result;

  try {
    return { ok: true, data: extractJson(result.text) as T, model: result.model };
  } catch {
    return {
      ok: false,
      status: 502,
      code: "provider_error",
      error: "La IA no devolvió un JSON válido. Prueba otra vez o cambia de modelo.",
    };
  }
}
