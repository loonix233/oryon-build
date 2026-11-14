import {
  authHeaders,
  modelsEndpoint,
  type AiProtocol,
} from "@/lib/ai/providers";

/**
 * Conexión rápida con solo la clave.
 *
 * Los proveedores conocidos tienen prefijos de clave distintivos. Cuando el
 * prefijo no basta (por ejemplo `sk-`, que comparten OpenAI y DeepSeek) se
 * prueban en orden y se para en el primero que acepta la clave. Nunca se envía
 * una clave a un proveedor que no corresponda a su prefijo.
 */

export interface AutoProvider {
  id: string;
  label: string;
  protocol: AiProtocol;
  baseUrl: string;
  models: string[];
}

const AUTO_PROVIDERS: readonly AutoProvider[] = [
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    models: [
      "claude-sonnet-4-5",
      "claude-3-7-sonnet-latest",
      "claude-3-5-haiku-latest",
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    protocol: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    models: [
      "openai/gpt-4o-mini",
      "google/gemini-2.0-flash-001",
      "meta-llama/llama-3.3-70b-instruct",
    ],
  },
  {
    id: "groq",
    label: "Groq",
    protocol: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
  },
  {
    id: "gemini",
    label: "Google Gemini",
    protocol: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    models: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"],
  },
  {
    id: "xai",
    label: "xAI (Grok)",
    protocol: "openai",
    baseUrl: "https://api.x.ai/v1",
    models: ["grok-4", "grok-3-mini", "grok-3"],
  },
  {
    id: "openai",
    label: "OpenAI",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o", "gpt-4.1"],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    models: ["deepseek-chat"],
  },
  {
    id: "mistral",
    label: "Mistral",
    protocol: "openai",
    baseUrl: "https://api.mistral.ai/v1",
    models: ["mistral-small-latest", "mistral-large-latest"],
  },
] as const;

const PROVIDER_BY_ID = new Map(AUTO_PROVIDERS.map((item) => [item.id, item]));

const PREFIX_RULES: ReadonlyArray<{ pattern: RegExp; ids: string[] }> = [
  { pattern: /^sk-ant-/, ids: ["anthropic"] },
  { pattern: /^sk-or-v1-/, ids: ["openrouter"] },
  { pattern: /^gsk_/, ids: ["groq"] },
  { pattern: /^AIza/, ids: ["gemini"] },
  { pattern: /^xai-/, ids: ["xai"] },
  { pattern: /^sk-(proj-|svcacct-)/, ids: ["openai"] },
  { pattern: /^sk-/, ids: ["openai", "deepseek"] },
  { pattern: /^[A-Za-z0-9]{32}$/, ids: ["mistral"] },
];

/** Proveedores compatibles con el prefijo de la clave, en orden de intento. */
export function candidateProvidersForKey(apiKey: string): AutoProvider[] {
  const key = apiKey.trim();
  const rule = PREFIX_RULES.find((item) => item.pattern.test(key));
  if (!rule) return [];
  return rule.ids
    .map((id) => PROVIDER_BY_ID.get(id))
    .filter((item): item is AutoProvider => Boolean(item));
}

/** Lista de modelos del proveedor; null si la clave no sirve o no hay red. */
export async function listProviderModels(
  provider: AutoProvider,
  apiKey: string,
): Promise<string[] | null> {
  try {
    const response = await fetch(
      modelsEndpoint(provider.protocol, provider.baseUrl),
      {
        headers: authHeaders(provider.protocol, apiKey),
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (!response.ok) return null;

    const payload = (await response.json().catch(() => null)) as {
      data?: Array<{ id?: unknown }>;
      models?: Array<{ name?: unknown }>;
    } | null;
    if (!payload) return null;

    const raw = Array.isArray(payload.data)
      ? payload.data.map((item) => item?.id)
      : Array.isArray(payload.models)
        ? payload.models.map((item) => item?.name)
        : [];

    return raw
      .map((item) =>
        typeof item === "string" ? item.replace(/^models\//, "") : "",
      )
      .filter(Boolean);
  } catch {
    return null;
  }
}

/** Primer modelo preferido que el proveedor ofrece de verdad. */
export function pickModel(
  provider: AutoProvider,
  available: string[],
): string | null {
  return provider.models.find((model) => available.includes(model)) ?? null;
}
