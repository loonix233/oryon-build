import { prisma } from "@/lib/db";
import type { ParsedSignal } from "@/lib/telegram/parse";
import {
  executeSignalClose,
  executeSignalModify,
  executeSignalTrade,
  getTelegramAccountSettings,
  sizingFromSettings,
  type TradeSizing,
} from "@/lib/telegram/ingest";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

export interface StoredExecutionResult {
  ok: boolean;
  error?: string;
  ticket?: string;
  rejected?: boolean;
  volume?: number;
  /** Take profit usado, incluido el automático si la señal no traía. */
  tp?: number | null;
}

function asParsed(row: {
  action: string;
  symbol: string;
  side: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  confidence: number;
  reason: string;
}): ParsedSignal {
  return {
    action: row.action as ParsedSignal["action"],
    symbol: row.symbol,
    side: row.side as ParsedSignal["side"],
    entry: row.entry,
    sl: row.sl,
    tp: row.tp,
    confidence: row.confidence,
    reason: row.reason,
  };
}

/**
 * Ejecuta en MetaTrader una señal ya guardada.
 *
 * Manual (botón de la bandeja) se salta el umbral: el usuario lo ha pedido de
 * forma explícita. La comprobación de cuenta real y el límite de posiciones se
 * siguen aplicando.
 */
export async function executeStoredSignal(
  userId: string,
  signalId: string,
  options: { ignoreThreshold?: boolean; sizing?: TradeSizing | null } = {},
): Promise<StoredExecutionResult> {
  await ensureTelegramSchema();

  const row = await prisma.signal.findFirst({
    where: { id: signalId, userId },
    select: {
      id: true,
      action: true,
      symbol: true,
      side: true,
      entry: true,
      sl: true,
      tp: true,
      confidence: true,
      status: true,
      reason: true,
    },
  });
  if (!row) return { ok: false, error: "Señal no encontrada." };
  if (row.status === "executed") {
    return { ok: false, error: "Esa señal ya se ejecutó." };
  }
  if (row.action !== "open" && row.action !== "close" && row.action !== "modify") {
    return { ok: false, error: "Esa señal no es una orden." };
  }

  const settings = await getTelegramAccountSettings(userId);
  if (!options.ignoreThreshold && row.confidence < settings.autoExecuteMinConfidence) {
    return {
      ok: false,
      error: `Confianza ${Math.round(row.confidence * 100)}%: por debajo del mínimo ${Math.round(settings.autoExecuteMinConfidence * 100)}%.`,
    };
  }

  const parsed = asParsed(row);
  const result: StoredExecutionResult =
    parsed.action === "open"
      ? await executeSignalTrade(
          userId,
          parsed,
          settings,
          // El tamaño elegido en el diálogo manda; si no hay, se usa el de los
          // ajustes (el mismo que la ejecución automática).
          options.sizing ?? sizingFromSettings(settings),
        )
      : parsed.action === "close"
        ? await executeSignalClose(userId, parsed, settings)
        : await executeSignalModify(userId, parsed, settings);

  const size = result.volume ? `, ${result.volume} lotes` : "";
  const note = result.ok
    ? `Ejecutada a mano${result.ticket ? ` (ticket ${result.ticket}${size})` : ""}.`
    : `No ejecutada: ${result.error ?? "motivo desconocido"}.`;

  // Nunca se guarda «error»: si no se pudo, queda como no ejecutada para que el
  // estado de la bandeja hable de la operación y no del fallo interno.
  await prisma.signal
    .update({
      where: { id: row.id, userId },
      data: {
        status: result.ok ? "executed" : "rejected",
        reason: `${note} ${row.reason}`.slice(0, 300),
        ...(result.tp !== undefined && result.tp !== null
          ? { tp: result.tp }
          : {}),
      },
    })
    .catch(() => null);

  return result;
}

/** Ejecuta todas las órdenes pendientes de la bandeja, de la más antigua a la más nueva. */
export async function executePendingSignals(
  userId: string,
  options: { ignoreThreshold?: boolean } = {},
): Promise<{
  executed: number;
  failed: number;
  results: Array<{ id: string; ok: boolean; error?: string }>;
}> {
  const rows = await prisma.signal.findMany({
    where: {
      userId,
      action: { in: ["open", "close", "modify"] },
      status: { not: "executed" },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
    select: { id: true },
  });

  const results: Array<{ id: string; ok: boolean; error?: string }> = [];
  for (const row of rows) {
    const result = await executeStoredSignal(userId, row.id, options);
    results.push({ id: row.id, ok: result.ok, error: result.error });
  }

  return {
    executed: results.filter((item) => item.ok).length,
    failed: results.filter((item) => !item.ok).length,
    results,
  };
}
