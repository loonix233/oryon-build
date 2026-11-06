import { prisma } from "@/lib/db";

/**
 * Limpieza de la bandeja de Telegram.
 *
 * Los mensajes no son un archivo histórico: sirven para ver lo que acaba de
 * llegar. Se borran solos pasados los días que elija el usuario (0 = nunca).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_RETENTION_DAYS = 7;

/** Fecha de corte para una retención en días. `null` = no borrar nada. */
export function retentionCutoff(days: number, now = Date.now()): Date | null {
  if (!Number.isFinite(days) || days <= 0) return null;
  const safe = Math.min(Math.floor(days), 3650);
  return new Date(now - safe * DAY_MS);
}

/** Borra los mensajes más antiguos que la retención guardada. */
export async function pruneTelegramSignals(userId: string): Promise<number> {
  const account = await prisma.telegramAccount.findUnique({
    where: { userId },
    select: { signalRetentionDays: true },
  });

  const cutoff = retentionCutoff(
    account?.signalRetentionDays ?? DEFAULT_RETENTION_DAYS,
  );
  if (!cutoff) return 0;

  const result = await prisma.signal.deleteMany({
    where: { userId, createdAt: { lt: cutoff } },
  });
  return result.count;
}
