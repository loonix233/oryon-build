import { envAiConfig, type AiConfig } from "@/lib/ai/config";

/**
 * Cliente compartido para los proveedores compatibles con Chat Completions.
 *
 * La configuración llega de `resolveAiConfig(userId)` (preferencias del
 * usuario) o, si no hay, de las variables de entorno. Las rutas de IA no
 * repiten URL, clave, modelo ni manejo de tiempos de espera.
 */

const TIMEOUT_MS = 45_000;

export type AiJsonResult =
  | { ok: true; data: unknown; model: string }
  | { ok: false; status: number; error: string; code?: string };

export function isAiConfigured(config?: AiConfig): boolean {
  return (config ?? envAiConfig()).configured;
}

export function aiConfiguration(config?: AiConfig) {
  const resolved = config ?? envAiConfig();
  return {
    configured: resolved.configured,
    baseUrl: resolved.baseUrl,
    model: resolved.model,
    local: resolved.local,
    source: resolved.source,
  };
}

/** Comprueba que el proveedor responda sin esperar demasiado. */
export async function checkAiConnection(config?: AiConfig): Promise<boolean> {
  const resolved = config ?? envAiConfig();
  if (!resolved.configured) return false;

  try {
    const response = await fetch(`${resolved.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${resolved.apiKey}` },
      signal: AbortSignal.timeout(1_500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function aiNotConfiguredResponse(): Response {
  return Response.json(
    {
      error:
        "La IA no está configurada. Entra en Operador → IA y conecta tu proveedor (OpenAI, OpenRouter, Groq, Ollama o LM Studio). También puedes definir ORYON_AI_API_KEY en el servidor.",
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

/** Pide al modelo una respuesta JSON y normaliza todos los fallos. */
export async function requestAiJson(
  system: string,
  user: string,
  temperature = 0.2,
  config?: AiConfig,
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
  }, TIMEOUT_MS);

  try {
    const response = await fetch(`${resolved.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${resolved.apiKey}`,
      },
      body: JSON.stringify({
        model: resolved.model,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        `[ai] proveedor ${response.status}: ${detail.slice(0, 300)}`,
      );
      return {
        ok: false,
        status: 502,
        error: `El proveedor de IA respondió con error ${response.status}. Revisa la configuración del modelo.`,
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };

    const content = payload.choices?.[0]?.message?.content;

    if (typeof content !== "string" || content.trim().length === 0) {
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
        error: "La IA tardó demasiado en responder. Inténtalo de nuevo.",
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
    const response = await fetch(`${resolved.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${resolved.apiKey}`,
      },
      body: JSON.stringify({
        model: resolved.model,
        temperature,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: user },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[ai] visión ${response.status}: ${detail.slice(0, 300)}`);
      return {
        ok: false,
        status: 502,
        error:
          "El modelo no pudo leer la imagen. Comprueba que el modelo configurado acepta visión.",
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;

    if (typeof content !== "string" || content.trim().length === 0) {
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
