import {
  authHeaders,
  modelsEndpoint,
  type AiProtocol,
} from "@/lib/ai/providers";

/**
 * Conexión rápida con solo la clave.
 *
 * Los proveedores conocidos tienen prefijos de clave distintivos. Cuando el
 * prefijo no basta (por ejemplo `sk-`, que comparten OpenAI, DeepSeek y
 * Moonshot) se prueban en orden y se para en el primero que acepta la clave.
 * Nunca se envía una clave a un proveedor que no corresponda a su prefijo; si
 * el prefijo es desconocido, la interfaz pide elegir el proveedor.
 */

export interface AutoProvider {
  id: string;
  label: string;
  protocol: AiProtocol;
  baseUrl: string;
  models: string[];
}

/** Proveedores que se pueden elegir a mano si el prefijo no se reconoce. */
export const AUTO_PROVIDERS: readonly AutoProvider[] = [
  {
    id: "openai",
    label: "OpenAI",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o", "gpt-4.1"],
  },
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
    id: "gemini",
    label: "Google Gemini",
    protocol: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    models: [
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.7-flash",
      "gemini-3.8-flash",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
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
  {
    id: "xai",
    label: "xAI (Grok)",
    protocol: "openai",
    baseUrl: "https://api.x.ai/v1",
    models: ["grok-4", "grok-3-mini", "grok-3"],
  },
  {
    id: "together",
    label: "Together AI",
    protocol: "openai",
    baseUrl: "https://api.together.xyz/v1",
    models: [
      "meta-llama/Llama-3.3-70B-Instruct-Turbo",
      "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo",
    ],
  },
  {
    id: "perplexity",
    label: "Perplexity",
    protocol: "openai",
    baseUrl: "https://api.perplexity.ai",
    models: ["sonar", "sonar-pro"],
  },
  {
    id: "fireworks",
    label: "Fireworks AI",
    protocol: "openai",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    models: ["accounts/fireworks/models/llama-v3p3-70b-instruct"],
  },
  {
    id: "cerebras",
    label: "Cerebras",
    protocol: "openai",
    baseUrl: "https://api.cerebras.ai/v1",
    models: ["llama-3.3-70b", "llama3.1-8b"],
  },
  {
    id: "github",
    label: "GitHub Models",
    protocol: "openai",
    baseUrl: "https://models.inference.ai.azure.com",
    models: ["gpt-4o-mini", "gpt-4o"],
  },
  {
    id: "huggingface",
    label: "Hugging Face",
    protocol: "openai",
    baseUrl: "https://router.huggingface.co/v1",
    models: ["meta-llama/Llama-3.3-70B-Instruct"],
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    protocol: "openai",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    models: ["meta/llama-3.3-70b-instruct"],
  },
  {
    id: "moonshot",
    label: "Moonshot (Kimi)",
    protocol: "openai",
    baseUrl: "https://api.moonshot.cn/v1",
    models: ["moonshot-v1-8k", "moonshot-v1-32k"],
  },
] as const;

export const AUTO_PROVIDER_OPTIONS = AUTO_PROVIDERS.map(({ id, label }) => ({
  id,
  label,
}));

const PROVIDER_BY_ID = new Map(AUTO_PROVIDERS.map((item) => [item.id, item]));

const PREFIX_RULES: ReadonlyArray<{ pattern: RegExp; ids: string[] }> = [
  { pattern: /^AQ\./i, ids: ["gemini"] },
  { pattern: /^AIza/, ids: ["gemini"] },
  { pattern: /^sk-ant-/, ids: ["anthropic"] },
  { pattern: /^sk-or-/, ids: ["openrouter"] },
  { pattern: /^gsk_/, ids: ["groq"] },
  { pattern: /^AIza/, ids: ["gemini"] },
  { pattern: /^xai-/, ids: ["xai"] },
  { pattern: /^pplx-/, ids: ["perplexity"] },
  { pattern: /^fw_/, ids: ["fireworks"] },
  { pattern: /^csk-/, ids: ["cerebras"] },
  { pattern: /^github_pat_/, ids: ["github"] },
  { pattern: /^hf_/, ids: ["huggingface"] },
  { pattern: /^nvapi-/, ids: ["nvidia"] },
  { pattern: /^sk-(proj-|svcacct-|admin-)/, ids: ["openai"] },
  // `sk-` es genérico: se prueba primero OpenAI y luego los proveedores que
  // usan el mismo formato. Se para en el primero que acepta la clave.
  { pattern: /^sk[-_]/, ids: ["openai", "deepseek", "moonshot"] },
  { pattern: /^[A-Za-z0-9]{32}$/, ids: ["mistral"] },
];

/**
 * Limpia lo que suele venir al copiar una clave: comillas, `Bearer`,
 * `OPENAI_API_KEY=` o saltos de línea. Si el usuario pega la línea entera del
 * `.env`, se queda solo con la clave.
 */
export function normalizeApiKey(value: string): string {
  let key = value.trim();
  key = key.replace(/^["'`]+|["'`]+$/g, "").trim();
  key = key.replace(/^bearer\s+/i, "").trim();
  key = key.replace(
    /^(?:export\s+)?[A-Za-z0-9_]*(?:api[_-]?key|apikey|token)\s*=\s*/i,
    "",
  );
  key = key.replace(/^["'`]+|["'`]+$/g, "").trim();
  key = key.replace(/\s+/g, "");

  // Si el usuario pegó una frase ("mi clave es sk-..."), se queda con la parte
  // que tiene forma de clave.
  const embedded = key.match(
    /(?:AQ\.|sk[-_]|gsk_|AIza|xai-|pplx-|fw_|csk-|github_pat_|hf_|nvapi-)[A-Za-z0-9._=-]+/,
  );
  return embedded ? embedded[0] : key;
}

export function providerById(id: string): AutoProvider | null {
  return PROVIDER_BY_ID.get(id) ?? null;
}

/** Proveedores compatibles con el prefijo de la clave, en orden de intento. */
export function candidateProvidersForKey(apiKey: string): AutoProvider[] {
  const key = normalizeApiKey(apiKey);
  const rule = PREFIX_RULES.find((item) => item.pattern.test(key));
  if (!rule) return [];
  return rule.ids
    .map((id) => PROVIDER_BY_ID.get(id))
    .filter((item): item is AutoProvider => Boolean(item));
}

/** Lista de modelos del proveedor y, si falla, el código HTTP. */
export type ProviderModels =
  | { ok: true; models: string[] }
  | { ok: false; status?: number };

export async function fetchProviderModels(
  provider: AutoProvider,
  apiKey: string,
): Promise<ProviderModels> {
  try {
    const response = await fetch(
      modelsEndpoint(provider.protocol, provider.baseUrl),
      {
        headers: authHeaders(provider.protocol, apiKey),
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (!response.ok) return { ok: false, status: response.status };

    const payload = (await response.json().catch(() => null)) as {
      data?: Array<{ id?: unknown }>;
      models?: Array<{ name?: unknown }>;
    } | null;
    if (!payload) return { ok: false };

    const raw = Array.isArray(payload.data)
      ? payload.data.map((item) => item?.id)
      : Array.isArray(payload.models)
        ? payload.models.map((item) => item?.name)
        : [];

    return {
      ok: true,
      models: raw
        .map((item) =>
          typeof item === "string" ? item.replace(/^models\//, "") : "",
        )
        .filter(Boolean),
    };
  } catch {
    return { ok: false };
  }
}

/** Primer modelo preferido que el proveedor ofrece de verdad. */
export function pickModel(
  provider: AutoProvider,
  available: string[],
): string | null {
  // Gemini retira modelos antiguos para cuentas nuevas aunque sigan en
  // /models. Se elige la versión flash más reciente disponible.
  if (provider.id === "gemini") {
    // 3.5 es el modelo estable con generateContent; 3.8 puede tardar o dar
    // 503 mientras Google migra a su nueva Interactions API.
    const preferred = ["gemini-3.5-flash", "gemini-3.5-flash-lite"].find(
      (model) => available.includes(model),
    );
    if (preferred) return preferred;

    const latest = available
      .map((model) => {
        const match = /^gemini-(\d+(?:\.\d+)?)-flash$/i.exec(model);
        return match ? { model, version: Number(match[1]) } : null;
      })
      .filter((item): item is { model: string; version: number } =>
        Boolean(item),
      )
      .sort((a, b) => b.version - a.version)[0];
    if (latest && latest.version >= 3) return latest.model;
    if (available.includes("gemini-flash-latest")) {
      return "gemini-flash-latest";
    }
    if (latest) return latest.model;
  }

  return provider.models.find((model) => available.includes(model)) ?? null;
}

const NON_CHAT =
  /(embed|whisper|tts|audio|speech|transcri|image|dall|moderation|rerank|guard|safety|realtime|ocr)/i;
const PREFERRED =
  /(mini|flash|haiku|small|instant|8b|7b|70b|chat|instruct|sonar|turbo)/i;
const EXPENSIVE = /(opus|pro|large|405b|236b|o1|o3|o4)/i;

/**
 * Si el modelo preset ya no existe, elige uno de chat razonable de la lista.
 * Evita embeddings, audio e imágenes y prefiere modelos pequeños/rápidos.
 */
export function pickFallbackModel(available: string[]): string | null {
  let best: { model: string; score: number } | null = null;

  for (const model of available) {
    if (NON_CHAT.test(model)) continue;
    let score = 0;
    if (PREFERRED.test(model)) score += 2;
    if (EXPENSIVE.test(model)) score -= 2;
    if (!best || score > best.score) best = { model, score };
  }

  return best?.model ?? null;
}
