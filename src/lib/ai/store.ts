import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import {
  DEFAULT_BASE_URLS,
  normalizeProtocol,
  type AiProtocol,
} from "@/lib/ai/providers";
import { providerById } from "@/lib/ai/auto";
import { prisma } from "@/lib/db";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";
import type { AiConfig } from "@/lib/ai/config";

/**
 * Varias APIs de IA por usuario.
 *
 * La configuración activa sigue viviendo en las columnas `User.ai*` para que
 * todo el resto de la app (cliente, propuestas, Telegram…) no cambie. Esta
 * capa guarda la biblioteca de APIs y copia la elegida a esas columnas al
 * activarla.
 */

export interface AiProviderView {
  id: string;
  label: string;
  providerId: string;
  providerLabel: string;
  protocol: AiProtocol;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  keyHint: string;
  /** Orden de respaldo; menor se prueba antes. */
  priority: number;
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiProviderRow {
  id: string;
  label: string;
  providerId: string;
  protocol: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  keyHint: string;
  priority: number;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiProviderInput {
  id?: string;
  label?: string;
  providerId?: string;
  protocol?: string;
  baseUrl: string;
  model: string;
  apiKey?: string;
  activate?: boolean;
}

function trimBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

/** Etiqueta legible: preset conocido o, si no, nombre del host. */
export function providerLabelFor(
  providerId: string,
  protocol: AiProtocol,
  baseUrl: string,
): string {
  const preset = providerById(providerId);
  if (preset) return preset.label;
  try {
    const host = new URL(baseUrl).host.replace(/^www\./, "");
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(host)) return "Proveedor local";
    if (host) return host;
  } catch {
    // Sin URL válida se cae al nombre del protocolo.
  }
  if (protocol === "anthropic") return "Anthropic";
  if (protocol === "gemini") return "Google Gemini";
  return "API compatible";
}

/** Deduce el preset a partir de la URL para configuraciones antiguas o manuales. */
export function providerIdFor(baseUrl: string, protocol: AiProtocol): string {
  const normalized = trimBaseUrl(baseUrl);
  const preset = (
    [
      "openai",
      "anthropic",
      "gemini",
      "openrouter",
      "groq",
      "deepseek",
      "mistral",
      "xai",
      "together",
      "perplexity",
      "fireworks",
      "ollama",
      "lmstudio",
      "copilot",
    ] as const
  )
    .map((id) => providerById(id))
    .find(
      (item) =>
        item &&
        item.protocol === protocol &&
        trimBaseUrl(item.baseUrl) === normalized,
    );
  return preset?.id ?? "custom";
}

function defaultLabel(
  providerId: string,
  protocol: AiProtocol,
  baseUrl: string,
  model: string,
): string {
  const provider = providerLabelFor(providerId, protocol, baseUrl);
  return model ? `${provider} · ${model}` : provider;
}

function keyHint(key: string): string {
  const clean = key.trim();
  return clean.length >= 4 ? clean.slice(-4) : "";
}

function toView(row: AiProviderRow, active: boolean): AiProviderView {
  const protocol = normalizeProtocol(row.protocol);
  return {
    id: row.id,
    label: row.label || defaultLabel(row.providerId, protocol, row.baseUrl, row.model),
    providerId: row.providerId,
    providerLabel: providerLabelFor(row.providerId, protocol, row.baseUrl),
    protocol,
    baseUrl: row.baseUrl,
    model: row.model,
    hasKey: Boolean(row.apiKey),
    keyHint: row.keyHint,
    priority: row.priority,
    active,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function activeMatch(
  row: AiProviderRow,
  user: {
    aiProviderId: string;
    aiBaseUrl: string;
    aiModel: string;
    aiProtocol: string;
  } | null,
): boolean {
  if (!user) return false;
  if (user.aiProviderId) return row.id === user.aiProviderId;
  return (
    trimBaseUrl(row.baseUrl) === trimBaseUrl(user.aiBaseUrl) &&
    row.model === user.aiModel &&
    normalizeProtocol(row.protocol) === normalizeProtocol(user.aiProtocol)
  );
}

/**
 * Lista las APIs guardadas. Si la cuenta venía de la versión de una sola API,
 * convierte esa configuración en la primera entrada de la biblioteca.
 */
export async function listAiProviders(userId: string): Promise<AiProviderView[]> {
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
    return [];
  }
  if (!user) return [];

  let rows: AiProviderRow[] = [];
  try {
    rows = await prisma.aiProvider.findMany({
      where: { userId },
      orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
    });
  } catch {
    // La tabla aún no existe (build antiguo o migración pendiente).
    return [];
  }

  if (rows.length === 0 && user.aiBaseUrl && user.aiApiKey) {
    const protocol = normalizeProtocol(user.aiProtocol);
    const providerId = providerIdFor(user.aiBaseUrl, protocol);
    try {
      const created = await prisma.aiProvider.create({
        data: {
          userId,
          label: defaultLabel(providerId, protocol, user.aiBaseUrl, user.aiModel),
          providerId,
          protocol,
          baseUrl: trimBaseUrl(user.aiBaseUrl),
          model: user.aiModel,
          apiKey: user.aiApiKey,
          keyHint: "",
        },
      });
      await prisma.user.update({
        where: { id: userId },
        data: { aiProviderId: created.id },
      });
      user.aiProviderId = created.id;
      rows = [created];
    } catch {
      // Si falla la migración, la configuración activa sigue funcionando.
    }
  }

  return rows.map((row) => toView(row, activeMatch(row, user)));
}

/** La API activa o null si la configuración es suelta (env/manual antigua). */
export async function activeAiProviderId(userId: string): Promise<string> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { aiProviderId: true },
    });
    return user?.aiProviderId ?? "";
  } catch {
    return "";
  }
}

function validateBaseUrl(baseUrl: string): string {
  const normalized = trimBaseUrl(baseUrl);
  if (!normalized) {
    throw new Error("La URL del proveedor no es válida.");
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("La URL debe empezar por http:// o https://.");
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("La URL del proveedor no es válida.");
  }
  return normalized;
}

async function assertBaseUrlSafe(baseUrl: string): Promise<void> {
  await assertSafeRemoteUrl(baseUrl, { allowLocal: allowPrivateNetwork() });
}

/** Crea o edita una API y, si se pide, la deja activa. */
export async function saveAiProvider(
  userId: string,
  input: AiProviderInput,
): Promise<{ ok: true; provider: AiProviderView } | { ok: false; error: string }> {
  const protocol = normalizeProtocol(input.protocol);
  let baseUrl: string;
  try {
    baseUrl = validateBaseUrl(input.baseUrl || DEFAULT_BASE_URLS[protocol]);
    await assertBaseUrlSafe(baseUrl);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "La URL del proveedor no es válida.",
    };
  }

  const model = input.model.trim().slice(0, 120);
  if (!model) {
    return { ok: false, error: "Indica el modelo que quieres usar." };
  }

  const providerId =
    input.providerId?.trim() || providerIdFor(baseUrl, protocol);
  const label = (input.label ?? "").trim().slice(0, 80);
  const key = (input.apiKey ?? "").trim();

  let existing: AiProviderRow | null = null;
  if (input.id) {
    existing = await prisma.aiProvider.findFirst({
      where: { id: input.id, userId },
    });
    if (!existing) return { ok: false, error: "Esa API ya no existe." };
  }

  const data = {
    label: label || defaultLabel(providerId, protocol, baseUrl, model),
    providerId,
    protocol,
    baseUrl,
    model,
    ...(key
      ? { apiKey: encryptSecret(key), keyHint: keyHint(key) }
      : existing
        ? {}
        : { apiKey: "", keyHint: "" }),
  };

  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(
    (() => {
      try {
        return new URL(baseUrl).hostname;
      } catch {
        return "";
      }
    })(),
  );
  const hasStoredKey = Boolean(existing?.apiKey);
  if (!key && !hasStoredKey && !isLocal) {
    return {
      ok: false,
      error:
        "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.",
    };
  }

  let row: AiProviderRow;
  try {
    if (existing) {
      row = await prisma.aiProvider.update({
        where: { id: existing.id },
        data,
      });
    } else {
      const last = await prisma.aiProvider.findFirst({
        where: { userId },
        orderBy: { priority: "desc" },
        select: { priority: true },
      });
      row = await prisma.aiProvider.create({
        data: {
          userId,
          ...data,
          priority: (last?.priority ?? -1) + 1,
        },
      });
    }
  } catch {
    return { ok: false, error: "No se pudo guardar la API." };
  }

  if (input.activate !== false) {
    const activated = await activateAiProvider(userId, row.id);
    if (!activated.ok) return activated;
    row = activated.row;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      aiProviderId: true,
      aiBaseUrl: true,
      aiModel: true,
      aiProtocol: true,
    },
  });
  return { ok: true, provider: toView(row, activeMatch(row, user)) };
}

/** Copia la API elegida a la configuración activa de User. */
export async function activateAiProvider(
  userId: string,
  id: string,
): Promise<
  { ok: true; row: AiProviderRow } | { ok: false; error: string }
> {
  const row = await prisma.aiProvider.findFirst({ where: { id, userId } });
  if (!row) return { ok: false, error: "Esa API ya no existe." };

  const now = new Date();
  await prisma.user.update({
    where: { id: userId },
    data: {
      aiBaseUrl: row.baseUrl,
      aiModel: row.model,
      aiProtocol: normalizeProtocol(row.protocol),
      aiApiKey: row.apiKey,
      aiProviderId: row.id,
    },
  });
  const updated = await prisma.aiProvider.update({
    where: { id: row.id },
    data: { lastUsedAt: now },
  });
  return { ok: true, row: updated };
}

/**
 * Borra una API. Si era la activa, activa la siguiente; si no queda ninguna,
 * limpia la configuración del usuario.
 */
export async function deleteAiProvider(
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await prisma.aiProvider.findFirst({ where: { id, userId } });
  if (!row) return { ok: false, error: "Esa API ya no existe." };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiProviderId: true },
  });

  await prisma.aiProvider.delete({ where: { id: row.id } });

  if (user?.aiProviderId === row.id) {
    const next = await prisma.aiProvider.findFirst({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }],
    });
    if (next) {
      await activateAiProvider(userId, next.id);
    } else {
      await prisma.user.update({
        where: { id: userId },
        data: {
          aiBaseUrl: "",
          aiModel: "",
          aiProtocol: "openai",
          aiApiKey: "",
          aiProviderId: "",
        },
      });
    }
  }

  return { ok: true };
}

/** Configuración temporal de una API guardada, para probarla sin activarla. */
export async function providerConfig(
  userId: string,
  id: string,
): Promise<AiConfig | null> {
  const row = await prisma.aiProvider.findFirst({ where: { id, userId } });
  if (!row) return null;
  return rowToConfig(row);
}

function rowToConfig(row: AiProviderRow): AiConfig {
  const protocol = normalizeProtocol(row.protocol);
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(
    (() => {
      try {
        return new URL(row.baseUrl).hostname;
      } catch {
        return "";
      }
    })(),
  );
  const apiKey = row.apiKey ? decryptSecret(row.apiKey) : local ? "local" : "";
  return {
    id: row.id,
    baseUrl: row.baseUrl,
    apiKey,
    model: row.model,
    protocol,
    local,
    configured: Boolean(apiKey),
    source: "user",
  };
}

/**
 * Todas las APIs guardadas en orden de respaldo. La primera es la que se usa
 * como principal; las demás se prueban si falla por cuota, red o timeout.
 */
export async function providerConfigsForUser(
  userId: string,
): Promise<AiConfig[]> {
  try {
    const rows = await prisma.aiProvider.findMany({
      where: { userId },
      orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
    });
    return rows.map(rowToConfig).filter((config) => config.configured);
  } catch {
    return [];
  }
}

/** Sube o baja una API en el orden de respaldo. */
export async function moveAiProvider(
  userId: string,
  id: string,
  direction: "up" | "down",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rows = await prisma.aiProvider.findMany({
    where: { userId },
    orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
    select: { id: true },
  });
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return { ok: false, error: "Esa API ya no existe." };
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= rows.length) return { ok: true };

  try {
    // Primero se normalizan las prioridades para que no haya empates.
    await prisma.$transaction(
      rows.map((row, position) =>
        prisma.aiProvider.update({
          where: { id: row.id },
          data: { priority: position },
        }),
      ),
    );
    await prisma.$transaction([
      prisma.aiProvider.update({
        where: { id: rows[index].id },
        data: { priority: target },
      }),
      prisma.aiProvider.update({
        where: { id: rows[target].id },
        data: { priority: index },
      }),
    ]);
  } catch {
    return { ok: false, error: "No se pudo cambiar el orden de las APIs." };
  }
  return { ok: true };
}
