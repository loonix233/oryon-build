import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/ai/secrets";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import {
  isIntegrationKind,
  type IntegrationKind,
  type IntegrationView,
} from "@/lib/integrations/types";

export function generateWebhookToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string, hash: string): boolean {
  const candidate = Buffer.from(hashToken(token), "hex");
  const expected = Buffer.from(hash, "hex");
  return (
    candidate.length === expected.length && timingSafeEqual(candidate, expected)
  );
}

export function publicIntegration(row: {
  id: string;
  kind: string;
  label: string;
  enabled: boolean;
  status: string;
  lastError: string;
  lastCheckedAt: Date | null;
  lastEventAt: Date | null;
  eventCount: number;
  config: unknown;
}): IntegrationView {
  const config =
    row.config && typeof row.config === "object" && !Array.isArray(row.config)
      ? (row.config as Record<string, unknown>)
      : {};
  // Nunca se devuelve la API key ni el secreto. Solo datos de configuración
  // como testnet, cuenta o entorno.
  const publicConfig: Record<string, unknown> = {};
  for (const key of ["testnet", "environment", "accountId", "clientId", "apiKeyHint"]) {
    if (config[key] !== undefined) publicConfig[key] = config[key];
  }
  return {
    id: row.id,
    kind: isIntegrationKind(row.kind) ? row.kind : "tradingview",
    label: row.label,
    enabled: row.enabled,
    status: row.status,
    lastError: row.lastError,
    lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
    lastEventAt: row.lastEventAt?.toISOString() ?? null,
    eventCount: row.eventCount,
    config: publicConfig,
  };
}

export async function listIntegrations(
  userId: string,
): Promise<IntegrationView[]> {
  await ensureTradingFeatureSchema();
  const rows = await prisma.integration.findMany({
    where: { userId },
    orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(publicIntegration);
}

export async function createIntegration(
  userId: string,
  input: {
    kind: IntegrationKind;
    label?: string;
    config?: Record<string, unknown>;
    secret?: string;
  },
): Promise<{ ok: true; integration: IntegrationView; webhookUrl?: string } | { ok: false; error: string }> {
  await ensureTradingFeatureSchema();
  const label = (input.label ?? "").trim().slice(0, 80) || input.kind;
  const config = input.config ?? {};

  try {
    if (input.kind === "tradingview") {
      const { token, hash } = generateWebhookToken();
      const row = await prisma.integration.create({
        data: {
          userId,
          kind: input.kind,
          label,
          tokenHash: hash,
          status: "configured",
          config: config as Prisma.InputJsonValue,
        },
      });
      return {
        ok: true,
        integration: publicIntegration(row),
        webhookUrl: `/api/integrations/tradingview/${token}`,
      };
    }

    const secret = input.secret?.trim() ?? "";
    if ((input.kind === "binance" || input.kind === "bybit") && !secret) {
      return { ok: false, error: "Falta el API secret." };
    }

    const row = await prisma.integration.create({
      data: {
        userId,
        kind: input.kind,
        label,
        secretEncrypted: secret ? encryptSecret(secret) : "",
        status: "configured",
        config: config as Prisma.InputJsonValue,
      },
    });
    return { ok: true, integration: publicIntegration(row) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|constraint/i.test(message)) {
      return { ok: false, error: "Ya existe una conexión con esa etiqueta." };
    }
    return { ok: false, error: "No se pudo crear la conexión." };
  }
}
