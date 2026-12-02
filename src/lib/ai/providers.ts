import type { AiConfig } from "@/lib/ai/config";

/**
 * Dialectos de API que entiende Oryon.
 *
 * La mayoría de proveedores (OpenAI, OpenRouter, Groq, DeepSeek, Mistral, xAI,
 * Together, Ollama, LM Studio, pasarelas propias…) hablan el dialecto de
 * OpenAI. Anthropic y Google Gemini usan formatos distintos y se traducen aquí
 * para que el resto de la aplicación solo vea texto de entrada y de salida.
 */

export const AI_PROTOCOLS = ["openai", "anthropic", "gemini"] as const;
export type AiProtocol = (typeof AI_PROTOCOLS)[number];

export const DEFAULT_BASE_URLS: Record<AiProtocol, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
};

export const DEFAULT_MODELS: Record<AiProtocol, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-sonnet-4-5",
  gemini: "gemini-3.5-flash",
};

export function normalizeProtocol(value: unknown): AiProtocol {
  return typeof value === "string" &&
    (AI_PROTOCOLS as readonly string[]).includes(value)
    ? (value as AiProtocol)
    : "openai";
}

/** Deduce el dialecto por el host, para configuraciones antiguas o de entorno. */
export function inferProtocolFromUrl(baseUrl: string): AiProtocol {
  const value = baseUrl.toLowerCase();
  if (value.includes("anthropic.com")) return "anthropic";
  if (value.includes("generativelanguage.googleapis.com")) return "gemini";
  return "openai";
}

export function protocolLabel(protocol: AiProtocol): string {
  switch (protocol) {
    case "anthropic":
      return "Anthropic";
    case "gemini":
      return "Google Gemini";
    default:
      return "OpenAI compatible";
  }
}

function trimBase(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

/** URL de chat del dialecto, aceptando también un endpoint completo pegado. */
export function chatEndpoint(
  protocol: AiProtocol,
  baseUrl: string,
  model: string,
): string {
  const base = trimBase(baseUrl);

  if (protocol === "anthropic") {
    return base.endsWith("/messages") ? base : `${base}/messages`;
  }

  if (protocol === "gemini") {
    if (base.endsWith(":generateContent")) return base;
    if (/\/models\/[^/]+$/.test(base)) return `${base}:generateContent`;
    const modelId = model.replace(/^models\//, "");
    return `${base}/models/${encodeURIComponent(modelId)}:generateContent`;
  }

  return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
}

/** URL para comprobar la conexión y listar modelos. */
export function modelsEndpoint(protocol: AiProtocol, baseUrl: string): string {
  let base = trimBase(baseUrl);

  if (protocol === "gemini" && base.endsWith(":generateContent")) {
    base = base.replace(/\/models\/[^/]+:generateContent$/, "");
  }
  if (protocol === "anthropic" && base.endsWith("/messages")) {
    base = base.slice(0, -"/messages".length);
  }
  if (protocol === "openai" && base.endsWith("/chat/completions")) {
    base = base.slice(0, -"/chat/completions".length);
  }

  return `${base}/models`;
}

/** Cabeceras de autenticación propias de cada proveedor. */
export function authHeaders(
  protocol: AiProtocol,
  apiKey: string,
): Record<string, string> {
  switch (protocol) {
    case "anthropic":
      return {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      };
    case "gemini":
      return { "x-goog-api-key": apiKey };
    default:
      return { Authorization: `Bearer ${apiKey}` };
  }
}

function parseDataUrl(
  dataUrl: string,
): { mediaType: string; data: string } | null {
  const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!match) return null;
  return { mediaType: match[1], data: match[2] };
}

/** Cuerpo de la petición de chat, con o sin imagen adjunta. */
export function buildChatBody(input: {
  protocol: AiProtocol;
  model: string;
  system: string;
  user: string;
  temperature: number;
  imageDataUrl?: string;
  maxTokens?: number;
  /** La prueba de conexión pide texto plano; el resto, JSON estricto. */
  json?: boolean;
}): Record<string, unknown> {
  const {
    protocol,
    model,
    system,
    user,
    temperature,
    imageDataUrl,
    maxTokens = 4096,
    json = true,
  } = input;

  if (protocol === "anthropic") {
    const content: Array<Record<string, unknown>> = [];
    if (imageDataUrl) {
      const image = parseDataUrl(imageDataUrl);
      if (image) {
        content.push({
          type: "image",
          source: {
            type: "base64",
            media_type: image.mediaType,
            data: image.data,
          },
        });
      }
    }
    content.push({ type: "text", text: user });
    return {
      model,
      max_tokens: maxTokens,
      temperature,
      system,
      messages: [{ role: "user", content }],
    };
  }

  if (protocol === "gemini") {
    const parts: Array<Record<string, unknown>> = [];
    if (imageDataUrl) {
      const image = parseDataUrl(imageDataUrl);
      if (image) {
        parts.push({
          inline_data: { mime_type: image.mediaType, data: image.data },
        });
      }
    }
    parts.push({ text: user });
    return {
      model,
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        // JSON nativo: menos tokens, respuestas completas y menos reintentos.
        ...(json ? { responseMimeType: "application/json" } : {}),
        // Gemini 2.5 Flash y 3.x gastan segundos "pensando" antes de
        // contestar; con presupuesto 0 responden en segundos y no agotan el
        // tiempo de espera. 2.5 Pro exige un mínimo de 128 y los modelos
        // "-lite" no aceptan thinkingConfig (devuelven 400).
        ...(/^gemini-2\.5-pro/i.test(model)
          ? { thinkingConfig: { thinkingBudget: 128 } }
          : !/-lite$/i.test(model) &&
              /^gemini-(?:2\.5-flash|[3-9])/i.test(model)
            ? { thinkingConfig: { thinkingBudget: 0 } }
            : {}),
      },
    };
  }

  const content = imageDataUrl
    ? [
        { type: "text", text: user },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ]
    : user;

  return {
    model,
    temperature,
    messages: [
      { role: "system", content: system },
      { role: "user", content },
    ],
  };
}

/** Extrae el texto de la respuesta de cualquiera de los tres dialectos. */
export function extractResponseText(
  protocol: AiProtocol,
  payload: unknown,
): string {
  const body = payload as {
    content?: Array<{ type?: string; text?: string }>;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    choices?: Array<{ message?: { content?: unknown } }>;
  } | null;
  if (!body) return "";

  if (protocol === "anthropic") {
    const blocks = Array.isArray(body.content) ? body.content : [];
    return blocks
      .filter(
        (block) => block?.type === "text" && typeof block.text === "string",
      )
      .map((block) => block.text as string)
      .join("")
      .trim();
  }

  if (protocol === "gemini") {
    const parts = body.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return "";
    return parts
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }

  const content = body.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && "text" in part
          ? String((part as { text?: unknown }).text ?? "")
          : "",
      )
      .join("")
      .trim();
  }
  return "";
}

/** Cabeceras para una petición de chat completa. */
export function chatHeaders(
  protocol: AiProtocol,
  apiKey: string,
): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...authHeaders(protocol, apiKey),
  };
}

export function configChatEndpoint(config: AiConfig): string {
  return chatEndpoint(config.protocol, config.baseUrl, config.model);
}

export function configModelsEndpoint(config: AiConfig): string {
  return modelsEndpoint(config.protocol, config.baseUrl);
}
