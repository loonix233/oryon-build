import { decryptSecret } from "@/lib/ai/secrets";
import {
  DEFAULT_BASE_URLS,
  DEFAULT_MODELS,
  inferProtocolFromUrl,
  normalizeProtocol,
  type AiProtocol,
} from "@/lib/ai/providers";
import { prisma } from "@/lib/db";
import {
  listAiProviders,
  providerConfigsForUser,
  type AiProviderView,
} from "@/lib/ai/store";

/**
 * Configuración de IA por usuario.
 *
 * Prioridad: configuración guardada por el usuario → variables de entorno del
 * servidor. Así una instalación recién descargada funciona sin `.env` en cuanto
 * el usuario conecta su propia clave o un proveedor local.
 */

export type AiSource = "env" | "user" | "auto" | "none";

export interface AiConfig {
  /**
   * Id de la API guardada de la que sale esta configuración. Se usa para no
   * repetir la principal en la cadena de respaldo.
   */
  id?: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  protocol: AiProtocol;
  local: boolean;
  configured: boolean;
  source: AiSource;
  /** APIs guardadas que se prueban si esta falla (cuota, red o timeout). */
  fallbacks?: AiConfig[];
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
  protocol: AiProtocol;
  local: boolean;
  source: AiSource;
  hasKey: boolean;
  envConfigured: boolean;
  envBaseUrl: string;
  envModel: string;
  userBaseUrl: string;
  userModel: string;
  userProtocol: AiProtocol | "";
  userHasKey: boolean;
  /** APIs guardadas por el usuario, la activa incluida. */
  providers: AiProviderView[];
  activeProviderId: string;
}

export const DEFAULT_AI_BASE_URL = DEFAULT_BASE_URLS.openai;
export const DEFAULT_AI_MODEL = DEFAULT_MODELS.openai;

/**
 * Modelos que Google ha retirado para cuentas nuevas aunque sigan apareciendo
 * en /models. Se sustituyen por el vigente para no fallar en cada llamada.
 */
const RETIRED_GEMINI_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
]);

/** Sustituye un modelo retirado de Gemini por el vigente. */
export function upgradeGeminiModel(
  protocol: AiProtocol,
  model: string,
): string {
  return protocol === "gemini" && RETIRED_GEMINI_MODELS.has(model)
    ? DEFAULT_MODELS.gemini
    : model;
}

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
    "";
  const protocol = normalizeProtocol(
    process.env.ORYON_AI_PROTOCOL?.trim() ||
      (rawBase ? inferProtocolFromUrl(rawBase) : "openai"),
  );
  const defaultBase = DEFAULT_BASE_URLS[protocol];
  const baseUrl = normalizeBaseUrl(rawBase) || defaultBase;
  const local = isLocalAiUrl(baseUrl);
  const envKey =
    process.env.ORYON_AI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    "";
  const apiKey = envKey || (local ? "local" : "");
  const model =
    process.env.ORYON_AI_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    DEFAULT_MODELS[protocol];

  return {
    baseUrl,
    apiKey,
    model,
    protocol,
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
    aiProviderId: string;
    aiBaseUrl: string;
    aiApiKey: string;
    aiModel: string;
    aiProtocol: string;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        aiProviderId: true,
        aiBaseUrl: true,
        aiApiKey: true,
        aiModel: true,
        aiProtocol: true,
      },
    });
  } catch {
    return env;
  }

  if (!user) return env;

  const userBase = normalizeBaseUrl(user.aiBaseUrl);
  const userModel = user.aiModel.trim();
  const userKey = user.aiApiKey ? decryptSecret(user.aiApiKey) : "";
  const storedProtocol = normalizeProtocol(user.aiProtocol);
  const protocol =
    storedProtocol === "openai"
      ? inferProtocolFromUrl(userBase || env.baseUrl)
      : storedProtocol;
  const baseUrl =
    userBase ||
    (protocol === env.protocol ? env.baseUrl : DEFAULT_BASE_URLS[protocol]);
  const local = isLocalAiUrl(baseUrl);
  const model = upgradeGeminiModel(
    protocol,
    userModel ||
      (protocol === env.protocol ? env.model : DEFAULT_MODELS[protocol]),
  );

  let apiKey = userKey;
  const hasUserConfig = Boolean(
    userBase || userKey || userModel || storedProtocol !== "openai",
  );
  const sameEndpoint = protocol === env.protocol && baseUrl === env.baseUrl;

  if (!apiKey) {
    if (local) {
      apiKey = "local";
    } else if (hasUserConfig) {
      // Si el usuario apunta a otro endpoint o protocolo, la clave del
      // servidor no sirve.
      apiKey = sameEndpoint ? env.apiKey : "";
    } else {
      apiKey = env.apiKey;
    }
  }

  const configured = apiKey.length > 0;

  if (!configured && !hasUserConfig && !env.configured) {
    const detected = await detectLocalAi();
    if (detected) {
      return attachFallbacks(userId, user.aiProviderId, {
        baseUrl: detected.baseUrl,
        apiKey: "local",
        model: detected.model,
        protocol: "openai",
        local: true,
        configured: true,
        source: "auto",
      });
    }
  }

  return attachFallbacks(userId, user.aiProviderId, {
    baseUrl,
    apiKey,
    model,
    protocol,
    local,
    configured,
    source: configured ? (hasUserConfig ? "user" : "env") : "none",
  });
}

/**
 * Añade las demás APIs guardadas como respaldo, en su orden. Se excluye la
 * activa para no repetirla y se limita la cadena para no encadenar esperas
 * eternas si todas están caídas.
 */
async function attachFallbacks(
  userId: string,
  activeId: string,
  config: AiConfig,
): Promise<AiConfig> {
  const chain = await providerConfigsForUser(userId);
  const fallbacks = chain
    .filter(
      (candidate) =>
        candidate.id !== activeId &&
        !(
          candidate.baseUrl === config.baseUrl &&
          candidate.model === config.model &&
          candidate.protocol === config.protocol &&
          candidate.apiKey === config.apiKey
        ),
    )
    .slice(0, 6);
  return fallbacks.length > 0 ? { ...config, fallbacks } : config;
}

export async function aiSettingsView(userId: string): Promise<AiSettingsView> {
  const env = envAiConfig();
  const config = await resolveAiConfig(userId);
  const providers = await listAiProviders(userId);

  let user: {
    aiBaseUrl: string;
    aiApiKey: string;
    aiModel: string;
    aiProtocol: string;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        aiBaseUrl: true,
        aiApiKey: true,
        aiModel: true,
        aiProtocol: true,
      },
    });
  } catch {
    user = null;
  }

  return {
    configured: config.configured,
    baseUrl: config.baseUrl,
    model: config.model,
    protocol: config.protocol,
    local: config.local,
    source: config.source,
    hasKey: Boolean(user?.aiApiKey) || Boolean(env.apiKey && !env.local),
    envConfigured: env.configured,
    envBaseUrl: env.baseUrl,
    envModel: env.model,
    userBaseUrl: user?.aiBaseUrl ?? "",
    userModel: user?.aiModel ?? "",
    userProtocol: user?.aiBaseUrl ? normalizeProtocol(user.aiProtocol) : "",
    userHasKey: Boolean(user?.aiApiKey),
    providers,
    activeProviderId: providers.find((item) => item.active)?.id ?? "",
  };
}
