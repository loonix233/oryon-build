import { envAiConfig, type AiConfig } from "@/lib/ai/config";
import { isDesktopRuntime } from "@/lib/runtime/desktop";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";
import {
  buildChatBody,
  chatHeaders,
  configChatEndpoint,
  extractResponseText,
  modelsEndpoint,
  authHeaders,
} from "@/lib/ai/providers";

/**
 * Cliente compartido para los proveedores compatibles con Chat Completions.
 *
 * La configuración llega de `resolveAiConfig(userId)` (preferencias del
 * usuario) o, si no hay, de las variables de entorno. Las rutas de IA no
 * repiten URL, clave, modelo ni manejo de tiempos de espera.
 */

/**
 * Tiempo máximo de una petición JSON. Gemini 2.5 Flash puede tardar si entra
 * en modo "pensando"; el cuerpo desactiva ese modo, y este margen cubre redes
 * lentas o prompts grandes. Se puede ajustar con ORYON_AI_TIMEOUT_MS.
 */
const TIMEOUT_MS = (() => {
  const value = Number(process.env.ORYON_AI_TIMEOUT_MS);
  return Number.isFinite(value) && value >= 10_000 ? value : 60_000;
})();

/**
 * Margen para generar una estrategia. En escritorio no hay límite de función
 * serverless y conviene esperar a los modelos que piensan; en la web se deja
 * por debajo del límite de la plataforma.
 */
const JSON_TIMEOUT_MS = (() => {
  const value = Number(process.env.ORYON_AI_JSON_TIMEOUT_MS);
  if (Number.isFinite(value) && value >= 10_000) return value;
  return isDesktopRuntime() ? 90_000 : 50_000;
})();

/** Reintento con el modelo lite cuando el principal se queda sin tiempo. */
const LITE_TIMEOUT_MS = 45_000;

export type AiJsonResult =
  | { ok: true; data: unknown; model: string }
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
      suggestedModel?: string;
    };

export function isAiConfigured(config?: AiConfig): boolean {
  return (config ?? envAiConfig()).configured;
}

export function aiConfiguration(config?: AiConfig) {
  const resolved = config ?? envAiConfig();
  return {
    configured: resolved.configured,
    baseUrl: resolved.baseUrl,
    model: resolved.model,
    protocol: resolved.protocol,
    local: resolved.local,
    source: resolved.source,
  };
}

/** Comprueba que el proveedor responda sin esperar demasiado. */
export async function checkAiConnection(config?: AiConfig): Promise<boolean> {
  const resolved = config ?? envAiConfig();
  if (!resolved.configured) return false;

  try {
    await assertSafeRemoteUrl(resolved.baseUrl, {
      allowLocal: allowPrivateNetwork(),
    });
    const response = await fetch(
      modelsEndpoint(resolved.protocol, resolved.baseUrl),
      {
        headers: authHeaders(resolved.protocol, resolved.apiKey),
        redirect: "manual",
        signal: AbortSignal.timeout(4_000),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export interface AiConnectionTest {
  ok: boolean;
  latencyMs?: number;
  status?: number;
  detail?: string;
  message?: string;
  code?: string;
  model?: string;
  suggestedModel?: string;
}

/**
 * Prueba real: pide al modelo una respuesta mínima. Valida a la vez la URL, la
 * clave y el nombre del modelo, que es donde suelen fallar las integraciones.
 */
export async function testAiConnection(
  config: AiConfig,
  allowSuggestedRetry = true,
): Promise<AiConnectionTest> {
  if (!config.apiKey && !config.local) {
    return { ok: false, code: "missing_key" };
  }

  try {
    await assertSafeRemoteUrl(config.baseUrl, {
      allowLocal: allowPrivateNetwork(),
    });
  } catch (error) {
    return {
      ok: false,
      code: "unsafe_url",
      message:
        error instanceof Error ? error.message : "La URL del proveedor no es segura.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  const started = Date.now();

  try {
    const response = await fetch(configChatEndpoint(config), {
      method: "POST",
      headers: chatHeaders(config.protocol, config.apiKey || "local"),
      body: JSON.stringify(
        buildChatBody({
          protocol: config.protocol,
          model: config.model,
          system: "You are a connection test. Answer with the single word OK.",
          user: "Reply with OK.",
          temperature: 0,
          maxTokens: 16,
          json: false,
        }),
      ),
      redirect: "manual",
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;

    if (!response.ok) {
      const failure = await readProviderFailure(
        response,
        config.model,
        configChatEndpoint(config),
      );
      if (
        allowSuggestedRetry &&
        failure.suggestedModel &&
        failure.suggestedModel !== config.model
      ) {
        const retry = await testAiConnection(
          { ...config, model: failure.suggestedModel },
          false,
        );
        if (retry.ok) {
          return { ...retry, model: failure.suggestedModel };
        }
      }
      return {
        ok: false,
        status: response.status,
        code: failure.code,
        message: failure.message,
        detail: failure.detail,
        suggestedModel: failure.suggestedModel,
        latencyMs,
      };
    }

    const payload = await response.json().catch(() => null);
    if (!extractResponseText(config.protocol, payload)) {
      return { ok: false, code: "empty_response", latencyMs };
    }

    return { ok: true, latencyMs, model: config.model };
  } catch {
    return {
      ok: false,
      code: "network_error",
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function aiNotConfiguredResponse(): Response {
  return Response.json(
    {
      error:
        "La IA no está configurada. Entra en Operador → IA y conecta tu proveedor: OpenAI, Anthropic, Google Gemini o cualquier API compatible. También puedes definir ORYON_AI_API_KEY en el servidor.",
      code: "not_configured",
    },
    { status: 503 },
  );
}

function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start < 0 || end <= start) {
    throw new Error("La respuesta no contiene un objeto JSON.");
  }

  return JSON.parse(cleaned.slice(start, end + 1));
}

interface ProviderFailure {
  message: string;
  code: string;
  retryAfterMs?: number;
  detail?: string;
  suggestedModel?: string;
}

/** Nombre legible del proveedor según la URL, para mensajes accionables. */
function providerLabel(url: string): string {
  let host = "";
  try {
    host = new URL(url).host;
  } catch {
    host = "";
  }
  if (host.includes("openai.com")) return "OpenAI";
  if (host.includes("googleapis.com")) return "Google Gemini";
  if (host.includes("anthropic.com")) return "Anthropic";
  if (host.includes("groq.com")) return "Groq";
  if (host.includes("deepseek.com")) return "DeepSeek";
  if (host.includes("openrouter.ai")) return "OpenRouter";
  return "";
}

/**
 * Traduce el error del proveedor a algo accionable. Un 429 no siempre es lo
 * mismo: puede ser un límite temporal (se reintenta) o falta de saldo/cuota
 * (reintentar no sirve y hay que avisar al usuario).
 */
async function readProviderFailure(
  response: Response,
  model: string,
  url: string,
): Promise<ProviderFailure> {
  const raw = await response.text().catch(() => "");
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }

  const body =
    parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  const error =
    body && typeof body.error === "object" && body.error
      ? (body.error as Record<string, unknown>)
      : body;
  const codeCandidate = [error?.code, error?.type, error?.status].find(
    (value) => typeof value === "string" && value.length > 0,
  );
  const code = typeof codeCandidate === "string" ? codeCandidate : "";
  const providerMessage =
    typeof error?.message === "string" ? error.message : "";
  const haystack = `${code} ${providerMessage}`.toLowerCase();
  const provider = providerLabel(url);
  // Gemini usa el mismo 429 para el límite por minuto y para la cuota diaria.
  // Solo el segundo caso es definitivo; el primero se reintenta.
  const geminiDaily =
    /(per day|daily limit|free_tier_requests|quota exceeded for metric|limit:\s*\d+|model:)/i.test(
      haystack,
    );
  const quota =
    /(insufficient_quota|credit_balance_exhausted|billing_hard_limit|no credits|exceeded your current quota|resource has been exhausted|per day|daily limit)/i.test(
      haystack,
    );
  const retryHeader = Number(response.headers.get("retry-after"));
  const retryAfterMs =
    Number.isFinite(retryHeader) && retryHeader > 0
      ? retryHeader * 1000
      : undefined;

  console.error(`[ai] proveedor ${response.status}: ${raw.slice(0, 300)}`);

  if (
    response.status === 429 &&
    quota &&
    (provider !== "Google Gemini" || geminiDaily)
  ) {
    if (provider === "Google Gemini") {
      return {
        message:
          "Gemini ha agotado la cuota gratuita de ese modelo. El plan gratis limita las peticiones por día y modelo (por ejemplo, 20/día) y se reinicia a medianoche del Pacífico (~09:00 en España). Oryon prueba automáticamente el modelo lite de la misma generación, que tiene su propia cuota. Si tampoco funciona, cambia de modelo en Operador → IA o activa la facturación en Google AI Studio.",
        code: "insufficient_quota",
        detail: providerMessage || raw.slice(0, 300),
      };
    }
    return {
      message: provider === "OpenAI"
        ? "Tu cuenta de OpenAI no tiene saldo. Añade créditos en platform.openai.com/settings/organization/billing o conecta otra clave."
        : provider
          ? `Tu cuenta de ${provider} ha agotado la cuota o el saldo. Revisa tu plan en el panel del proveedor o conecta otra clave.`
          : "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos en el panel del proveedor o conecta otra clave.",
      code: "insufficient_quota",
      detail: providerMessage || raw.slice(0, 300),
    };
  }

  if (response.status === 429) {
    const seconds = retryAfterMs ? Math.max(1, Math.ceil(retryAfterMs / 1000)) : 0;
    return {
      message: seconds
        ? `El proveedor ha limitado las peticiones (HTTP 429). Espera ${seconds} s y vuelve a intentarlo.`
        : "El proveedor ha limitado las peticiones (HTTP 429). Espera unos segundos y vuelve a intentarlo.",
      code: "rate_limited",
      retryAfterMs,
      detail: providerMessage || raw.slice(0, 300),
    };
  }

  if (response.status === 401 || response.status === 403) {
    const provider = providerLabel(url);
    const accessToken =
      /access_token_type_unsupported|api key not valid|api_key_invalid/i.test(
        haystack,
      );
    return {
      message:
        provider === "Google Gemini" && accessToken
          ? "Esa clave de Gemini no es válida. Crea una API key en https://aistudio.google.com/app/apikey (empieza por AIza…) y pégala en Operador → IA. No uses un token OAuth de Google."
          : "La clave de API no es válida o no tiene permisos para ese modelo. Revísala o conecta otra clave.",
      code: "unauthorized",
      detail: providerMessage || raw.slice(0, 300),
    };
  }

  if (response.status === 404) {
    const suggested = /(?:use|try)\s+(?:models\/)?([A-Za-z0-9._-]+)/i
      .exec(providerMessage)?.[1]
      ?.replace(/[.,;:]+$/, "");
    return {
      message: `El modelo "${model}" no existe en el proveedor. Revisa el nombre del modelo.`,
      code: "model_not_found",
      detail: providerMessage || raw.slice(0, 300),
      suggestedModel: suggested,
    };
  }

  if (response.status === 400) {
    return {
      message:
        "El proveedor rechazó la petición. Revisa el nombre del modelo y el tipo de API.",
      code: "bad_request",
      detail: providerMessage || raw.slice(0, 300),
    };
  }

  // 500-504 suelen ser saturación pasajera del modelo (Gemini devuelve 503
  // "high demand"). Se reintentan antes de avisar al usuario.
  if (
    response.status === 500 ||
    response.status === 502 ||
    response.status === 503 ||
    response.status === 504
  ) {
    const provider = providerLabel(url);
    return {
      message:
        provider === "Google Gemini"
          ? `Gemini no está disponible ahora mismo (error ${response.status}). He reintentado varias veces sin éxito: espera un minuto y vuelve a probar, o cambia de modelo en Operador → IA.`
          : `El proveedor de IA no está disponible ahora mismo (error ${response.status}). He reintentado varias veces sin éxito: espera un minuto y vuelve a probar.`,
      code: "provider_unavailable",
      retryAfterMs,
      detail: providerMessage || raw.slice(0, 300),
    };
  }

  return {
    message: `El proveedor de IA respondió con error ${response.status}. Inténtalo de nuevo en unos minutos.`,
    code: "provider_error",
    detail: providerMessage || raw.slice(0, 300),
  };
}

/**
 * Envía la petición y reintenta solo fallos pasajeros (límite temporal o
 * saturación del modelo). Los errores de saldo/cuota no se arreglan esperando.
 */
const TRANSIENT_CODES = new Set(["rate_limited", "provider_unavailable"]);
const MAX_ATTEMPTS = 4;

async function postAiRequest(
  url: string,
  init: RequestInit,
  model: string,
): Promise<{ response: Response } | { failure: ProviderFailure }> {
  try {
    await assertSafeRemoteUrl(url, { allowLocal: allowPrivateNetwork() });
  } catch (error) {
    return {
      failure: {
        message:
          error instanceof Error
            ? error.message
            : "La URL del proveedor no es segura.",
        code: "unsafe_url",
      },
    };
  }

  let failure: ProviderFailure | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const response = await fetch(url, { ...init, redirect: "manual" });
    if (response.ok) return { response };

    failure = await readProviderFailure(response, model, url);
    if (
      !TRANSIENT_CODES.has(failure.code) ||
      attempt === MAX_ATTEMPTS - 1
    ) {
      return { failure };
    }

    const wait = Math.min(
      failure.retryAfterMs ?? 1_000 * 2 ** attempt,
      4_000,
    );
    await new Promise((resolve) => setTimeout(resolve, wait));
  }

  return {
    failure: failure ?? {
      message: "El proveedor de IA no respondió correctamente.",
      code: "provider_error",
    },
  };
}

/** Pide al modelo una respuesta JSON y normaliza todos los fallos. */
async function requestAiJsonOnce(
  system: string,
  user: string,
  temperature = 0.2,
  config?: AiConfig,
  timeoutMs = JSON_TIMEOUT_MS,
): Promise<AiJsonResult> {
  const resolved = config ?? envAiConfig();

  if (!resolved.configured) {
    return {
      ok: false,
      status: 503,
      error:
        "La IA no está configurada. Entra en Operador → IA y conecta tu proveedor.",
      code: "not_configured",
    };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const result = await postAiRequest(
      configChatEndpoint(resolved),
      {
        method: "POST",
        headers: chatHeaders(resolved.protocol, resolved.apiKey),
        body: JSON.stringify(
          buildChatBody({
            protocol: resolved.protocol,
            model: resolved.model,
            system,
            user,
            temperature,
          }),
        ),
        signal: controller.signal,
      },
      resolved.model,
    );

    if ("failure" in result) {
      const isLimit =
        result.failure.code === "rate_limited" ||
        result.failure.code === "insufficient_quota";
      return {
        ok: false,
        status: isLimit ? 429 : 502,
        error: result.failure.message,
        code: result.failure.code,
        suggestedModel: result.failure.suggestedModel,
      };
    }

    const response = result.response;
    const payload = await response.json().catch(() => null);
    const content = extractResponseText(resolved.protocol, payload);

    if (!content) {
      return {
        ok: false,
        status: 502,
        error: "El proveedor de IA devolvió una respuesta vacía.",
      };
    }

    try {
      return {
        ok: true,
        data: extractJson(content),
        model: resolved.model,
      };
    } catch {
      return {
        ok: false,
        status: 502,
        error: "La IA no devolvió un JSON válido. Inténtalo de nuevo.",
      };
    }
  } catch (error) {
    if (timedOut) {
      return {
        ok: false,
        status: 504,
        code: "timeout",
        error:
          "La IA tardó demasiado en responder. Prueba un modelo más rápido en Operador → IA o vuelve a intentarlo.",
      };
    }

    console.error("[ai] error de red:", error);
    return {
      ok: false,
      status: 502,
      error: resolved.local
        ? "No se pudo contactar con el proveedor local. Comprueba que Ollama, LM Studio o el proxy estén arrancados."
        : "No se pudo contactar con el proveedor de IA.",
      code: resolved.local ? "local_unreachable" : "network_error",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Si el proveedor retira un modelo y sugiere otro, se reintenta una vez con el
 * modelo recomendado. Así Gemini puede pasar de 2.5 a 3.8 sin tocar la config.
 */
/**
 * Códigos que merecen probar la siguiente API guardada. Un JSON inválido o una
 * propuesta fuera de esquema no se reintentan: el problema no es la conexión.
 */
const FAILOVER_CODES = new Set([
  "insufficient_quota",
  "rate_limited",
  "timeout",
  "network_error",
  "unauthorized",
  "provider_error",
  "provider_unavailable",
  "bad_request",
  "model_not_found",
]);

/** Modelo "lite" de la misma generación, con su propia cuota diaria. */
function geminiLiteModel(model: string): string | null {
  const match = /^gemini-([\d.]+)-flash(?:-latest)?$/i.exec(model.trim());
  return match ? `gemini-${match[1]}-flash-lite` : null;
}

/** Una llamada, con el reintento de modelo sugerido que ya usaba Gemini. */
async function requestOneWithModelSuggestion(
  system: string,
  user: string,
  temperature: number,
  config: AiConfig,
  timeoutMs = JSON_TIMEOUT_MS,
): Promise<AiJsonResult> {
  const first = await requestAiJsonOnce(
    system,
    user,
    temperature,
    config,
    timeoutMs,
  );
  if (
    !first.ok &&
    first.code === "model_not_found" &&
    first.suggestedModel &&
    first.suggestedModel !== config.model
  ) {
    return requestAiJsonOnce(system, user, temperature, {
      ...config,
      model: first.suggestedModel,
    }, timeoutMs);
  }
  return first;
}

export async function requestAiJson(
  system: string,
  user: string,
  temperature = 0.2,
  config?: AiConfig,
): Promise<AiJsonResult> {
  const primary = config ?? envAiConfig();
  const chain = [primary, ...(primary.fallbacks ?? [])];
  let last: AiJsonResult | null = null;
  let tried = 0;

  for (const candidate of chain) {
    if (!candidate.configured) continue;
    tried += 1;

    let result = await requestOneWithModelSuggestion(
      system,
      user,
      temperature,
      candidate,
    );

    // La cuota gratuita de Gemini es por modelo: si el configurado se quedó
    // sin cupo, se prueba el "lite" de la misma generación antes de pasar a
    // otra API. Los modelos lite no aceptan thinkingConfig, así que el cuerpo
    // se adapta solo (ver buildChatBody).
    const liteModel =
      candidate.protocol === "gemini"
        ? geminiLiteModel(candidate.model)
        : null;
    if (
      !result.ok &&
      result.code === "insufficient_quota" &&
      liteModel &&
      liteModel !== candidate.model
    ) {
      const lite = await requestOneWithModelSuggestion(
        system,
        user,
        temperature,
        { ...candidate, model: liteModel },
      );
      if (lite.ok) return lite;
      result = lite;
    }

    // Si el modelo principal se queda sin tiempo, el lite suele responder
    // antes. Solo en escritorio: en la web el límite de la función no permite
    // encadenar dos esperas largas.
    if (
      !result.ok &&
      result.code === "timeout" &&
      isDesktopRuntime() &&
      liteModel &&
      liteModel !== candidate.model
    ) {
      console.info(
        `[ai] ${candidate.model} agotó el tiempo; reintentando con ${liteModel}`,
      );
      const lite = await requestOneWithModelSuggestion(
        system,
        user,
        temperature,
        { ...candidate, model: liteModel },
        LITE_TIMEOUT_MS,
      );
      if (lite.ok) return lite;
      result = lite;
    }

    if (result.ok) return result;
    last = result;

    if (!result.code || !FAILOVER_CODES.has(result.code)) return result;
    if (chain.length > 1) {
      console.info(
        `[ai] ${candidate.model} falló (${result.code}); probando la siguiente API guardada`,
      );
    }
  }

  if (last) return last;
  return {
    ok: false,
    status: 503,
    error:
      tried === 0
        ? "La IA no está configurada. Entra en Operador → IA y conecta tu proveedor."
        : "Ninguna API de IA está disponible ahora mismo. Revisa las claves y las cuotas en Operador → IA.",
    code: "not_configured",
  };
}

/**
 * Igual que `requestAiJson`, pero con una imagen adjunta.
 *
 * Se usa para leer capturas de señales. El modelo tiene que aceptar visión;
 * si no, el proveedor devolverá un error y se explica al usuario.
 */
export async function requestAiVisionJson(
  system: string,
  user: string,
  imageDataUrl: string,
  temperature = 0.1,
  config?: AiConfig,
): Promise<AiJsonResult> {
  const resolved = config ?? envAiConfig();

  if (!resolved.configured) {
    return {
      ok: false,
      status: 503,
      error:
        "La lectura de imágenes necesita un modelo de IA configurado. Entra en Operador → IA y conecta tu proveedor.",
      code: "not_configured",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const result = await postAiRequest(
      configChatEndpoint(resolved),
      {
        method: "POST",
        headers: chatHeaders(resolved.protocol, resolved.apiKey),
        body: JSON.stringify(
          buildChatBody({
            protocol: resolved.protocol,
            model: resolved.model,
            system,
            user,
            temperature,
            imageDataUrl,
          }),
        ),
        signal: controller.signal,
      },
      resolved.model,
    );

    if ("failure" in result) {
      const isLimit =
        result.failure.code === "rate_limited" ||
        result.failure.code === "insufficient_quota";
      return {
        ok: false,
        status: isLimit ? 429 : 502,
        error: isLimit
          ? result.failure.message
          : "El modelo no pudo leer la imagen. Comprueba que el modelo configurado acepta visión.",
        code: result.failure.code,
      };
    }

    const response = result.response;
    const payload = await response.json().catch(() => null);
    const content = extractResponseText(resolved.protocol, payload);

    if (!content) {
      return {
        ok: false,
        status: 502,
        error: "El proveedor de IA devolvió una respuesta vacía.",
      };
    }

    try {
      return {
        ok: true,
        data: extractJson(content),
        model: resolved.model,
      };
    } catch {
      return {
        ok: false,
        status: 502,
        error: "La IA no devolvió un JSON válido al leer la imagen.",
      };
    }
  } catch (error) {
    if (controller.signal.aborted) {
      return {
        ok: false,
        status: 504,
        code: "timeout",
        error: "La IA tardó demasiado en leer la imagen.",
      };
    }
    console.error("[ai] error de red (visión):", error);
    return {
      ok: false,
      status: 502,
      error: "No se pudo contactar con el proveedor de IA para leer la imagen.",
      code: resolved.local ? "local_unreachable" : "network_error",
    };
  } finally {
    clearTimeout(timer);
  }
}
