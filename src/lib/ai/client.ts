/**
 * Cliente compartido para los proveedores compatibles con Chat Completions.
 *
 * Toda la configuración vive aquí: las rutas de IA no repiten URL, clave,
 * modelo ni manejo de tiempos de espera.
 */
const BASE_URL = (
  process.env.ORYON_AI_BASE_URL ??
  process.env.OPENAI_BASE_URL ??
  "https://api.openai.com/v1"
).replace(/\/$/, "");

/**
 * Los proveedores locales (proxy de Copilot, Ollama, LM Studio) no usan clave.
 * Para ellos basta con apuntar ORYON_AI_BASE_URL a localhost.
 */
const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(
  BASE_URL,
);

const API_KEY =
  process.env.ORYON_AI_API_KEY ??
  process.env.OPENAI_API_KEY ??
  (IS_LOCAL ? "local" : "");

export const AI_MODEL =
  process.env.ORYON_AI_MODEL ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";

const TIMEOUT_MS = 45_000;

export type AiJsonResult =
  | { ok: true; data: unknown; model: string }
  | { ok: false; status: number; error: string; code?: string };

export function isAiConfigured(): boolean {
  return API_KEY.length > 0;
}

export function aiNotConfiguredResponse(): Response {
  return Response.json(
    {
      error:
        "La generación con IA no está configurada. Define ORYON_AI_API_KEY (o OPENAI_API_KEY) y reinicia el servidor. Si usas un proveedor local, apunta ORYON_AI_BASE_URL a localhost.",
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
): Promise<AiJsonResult> {
  if (!isAiConfigured()) {
    return {
      ok: false,
      status: 503,
      error:
        "La generación con IA no está configurada. Define ORYON_AI_API_KEY (o OPENAI_API_KEY) y reinicia el servidor.",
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
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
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
      return { ok: true, data: extractJson(content), model: AI_MODEL };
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
      error: IS_LOCAL
        ? "No se pudo contactar con el proveedor local. ¿Está arrancado el proxy de Copilot? Ejecuta `npm run ai:proxy`."
        : "No se pudo contactar con el proveedor de IA.",
      code: IS_LOCAL ? "local_unreachable" : "network_error",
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
): Promise<AiJsonResult> {
  if (!isAiConfigured()) {
    return {
      ok: false,
      status: 503,
      error:
        "La lectura de imágenes necesita un modelo de IA configurado (ORYON_AI_API_KEY).",
      code: "not_configured",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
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
          "El modelo no pudo leer la imagen. Comprueba que ORYON_AI_MODEL acepta visión.",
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
      return { ok: true, data: extractJson(content), model: AI_MODEL };
    } catch {
      return {
        ok: false,
        status: 502,
        error: "La IA no devolvió un JSON válido al leer la imagen.",
      };
    }
  } catch (error) {
    if (controller.signal.aborted) {
      return { ok: false, status: 504, error: "La IA tardó demasiado en leer la imagen." };
    }
    console.error("[ai] error de red (visión):", error);
    return {
      ok: false,
      status: 502,
      error: "No se pudo contactar con el proveedor de IA para leer la imagen.",
    };
  } finally {
    clearTimeout(timer);
  }
}
