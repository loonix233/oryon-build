import { decryptSecret } from "@/lib/ai/secrets";
import { prisma } from "@/lib/db";

/**
 * Configuración de IA por usuario.
 *
 * Prioridad: configuración guardada por el usuario → variables de entorno del
 * servidor. Así una instalación recién descargada funciona sin `.env` en cuanto
 * el usuario conecta su propia clave o un proveedor local.
 */

export type AiSource = "env" | "user" | "auto" | "none";

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  local: boolean;
  configured: boolean;
  source: AiSource;
}

export interface DetectedAi {
  provider: string;
  label: string;
  baseUrl: string;
  model: string;
  models: string[];
}

const LOCAL_CANDIDATES = [
  {
    id: "ollama",
    label: "Ollama",
    baseUrl: "http://127.0.0.1:11434/v1",
    fallbackModel: "llama3.2",
  },
  {
    id: "lmstudio",
    label: "LM Studio",
    baseUrl: "http://127.0.0.1:1234/v1",
    fallbackModel: "local-model",
  },
  {
    id: "copilot",
    label: "Proxy de Copilot",
    baseUrl: "http://127.0.0.1:4141/v1",
    fallbackModel: "gpt-4.1",
  },
] as const;

let detectionCache: { at: number; value: DetectedAi | null } | null = null;
const DETECTION_TTL_MS = 60_000;

async function listLocalModels(baseUrl: string): Promise<string[]> {
  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: "Bearer local" },
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as {
      data?: Array<{ id?: unknown }>;
    };
    return (payload.data ?? [])
      .map((item) => (typeof item.id === "string" ? item.id : ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Busca un proveedor local compatible con OpenAI en los puertos habituales.
 * El resultado se cachea un minuto para no ralentizar cada llamada.
 */
export async function detectLocalAi(force = false): Promise<DetectedAi | null> {
  if (
    !force &&
    detectionCache &&
    Date.now() - detectionCache.at < DETECTION_TTL_MS
  ) {
    return detectionCache.value;
  }

  const results = await Promise.all(
    LOCAL_CANDIDATES.map(async (candidate) => ({
      ...candidate,
      models: await listLocalModels(candidate.baseUrl),
    })),
  );
  const found = results.find((candidate) => candidate.models.length > 0);

  const value: DetectedAi | null = found
    ? {
        provider: found.id,
        label: found.label,
        baseUrl: found.baseUrl,
        // El proxy de Copilot anuncia modelos que no siempre acepta en
        // /chat/completions; gpt-4.1 es el que funciona de forma estable.
        model:
          found.id === "copilot"
            ? found.fallbackModel
            : found.models[0] || found.fallbackModel,
        models: found.models.slice(0, 30),
      }
    : null;

  detectionCache = { at: Date.now(), value };
  return value;
}

export interface AiSettingsView {
  configured: boolean;
  baseUrl: string;
  model: string;
  local: boolean;
  source: AiSource;
  hasKey: boolean;
  envConfigured: boolean;
  envBaseUrl: string;
  envModel: string;
  userBaseUrl: string;
  userModel: string;
  userHasKey: boolean;
}

export const DEFAULT_AI_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_AI_MODEL = "gpt-4o-mini";

export function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export function isLocalAiUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(url.hostname)
    );
  } catch {
    return false;
  }
}

export function envAiConfig(): AiConfig {
  const rawBase =
    process.env.ORYON_AI_BASE_URL?.trim() ||
    process.env.OPENAI_BASE_URL?.trim() ||
    DEFAULT_AI_BASE_URL;
  const baseUrl = normalizeBaseUrl(rawBase) || DEFAULT_AI_BASE_URL;
  const local = isLocalAiUrl(baseUrl);
  const envKey =
    process.env.ORYON_AI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    "";
  const apiKey = envKey || (local ? "local" : "");
  const model =
    process.env.ORYON_AI_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    DEFAULT_AI_MODEL;

  return {
    baseUrl,
    apiKey,
    model,
    local,
    configured: apiKey.length > 0,
    source: apiKey.length > 0 ? "env" : "none",
  };
}

export async function resolveAiConfig(
  userId?: string | null,
): Promise<AiConfig> {
  const env = envAiConfig();
  if (!userId) return env;

  let user: {
    aiBaseUrl: string;
    aiApiKey: string;
    aiModel: string;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { aiBaseUrl: true, aiApiKey: true, aiModel: true },
    });
  } catch {
    return env;
  }

  if (!user) return env;

  const userBase = normalizeBaseUrl(user.aiBaseUrl);
  const userModel = user.aiModel.trim();
  const userKey = user.aiApiKey ? decryptSecret(user.aiApiKey) : "";
  const baseUrl = userBase || env.baseUrl;
  const local = isLocalAiUrl(baseUrl);
  const model = userModel || env.model;

  let apiKey = userKey;
  if (!apiKey) {
    if (userBase) {
      // Si el usuario apunta a otro endpoint, la clave del servidor no sirve.
      apiKey = local ? "local" : baseUrl === env.baseUrl ? env.apiKey : "";
    } else {
      apiKey = env.apiKey;
    }
  }

  const hasUserConfig = Boolean(userBase || userKey || userModel);
  const configured = apiKey.length > 0;

  if (!configured && !hasUserConfig && !env.configured) {
    const detected = await detectLocalAi();
    if (detected) {
      return {
        baseUrl: detected.baseUrl,
        apiKey: "local",
        model: detected.model,
        local: true,
        configured: true,
        source: "auto",
      };
    }
  }

  return {
    baseUrl,
    apiKey,
    model,
    local,
    configured,
    source: configured ? (hasUserConfig ? "user" : "env") : "none",
  };
}

export async function aiSettingsView(userId: string): Promise<AiSettingsView> {
  const env = envAiConfig();
  const config = await resolveAiConfig(userId);

  let user: {
    aiBaseUrl: string;
    aiApiKey: string;
    aiModel: string;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { aiBaseUrl: true, aiApiKey: true, aiModel: true },
    });
  } catch {
    user = null;
  }

  return {
    configured: config.configured,
    baseUrl: config.baseUrl,
    model: config.model,
    local: config.local,
    source: config.source,
    hasKey: Boolean(user?.aiApiKey) || Boolean(env.apiKey && !env.local),
    envConfigured: env.configured,
    envBaseUrl: env.baseUrl,
    envModel: env.model,
    userBaseUrl: user?.aiBaseUrl ?? "",
    userModel: user?.aiModel ?? "",
    userHasKey: Boolean(user?.aiApiKey),
  };
}
