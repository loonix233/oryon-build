import { prisma } from "@/lib/db";
import { notifyRunnerDown } from "@/lib/notifications/events";
import { logWarn } from "@/lib/observability/logger";

/**
 * Vigila que el PC del piloto siga enviando latidos.
 *
 * El runner reporta cada pocos segundos. Si pasan dos minutos sin noticias y
 * el piloto remoto está activado, se manda un aviso. No se repite hasta que el
 * PC vuelva a dar señales de vida.
 */
const CHECK_MS = 60_000;
const STALE_MS = 2 * 60_000;
const NOTICE_COOLDOWN_MS = 6 * 60 * 60_000;

const globalForWatchdog = globalThis as unknown as {
  __oryonRunnerWatchdog?: ReturnType<typeof setInterval>;
  __oryonRunnerNotices?: Map<string, number>;
};

function notices(): Map<string, number> {
  if (!globalForWatchdog.__oryonRunnerNotices) {
    globalForWatchdog.__oryonRunnerNotices = new Map();
  }
  return globalForWatchdog.__oryonRunnerNotices;
}

export function noteRunnerHeartbeat(userId: string): void {
  notices().delete(userId);
}

export async function checkRunnerHealth(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - STALE_MS);
    const rows = await prisma.runnerInfo.findMany({
      where: { lastSeenAt: { lt: cutoff } },
      select: {
        userId: true,
        host: true,
        account: true,
        lastSeenAt: true,
        user: {
          select: {
            remoteBot: { select: { enabled: true } },
            deployments: {
              where: { status: { in: ["running", "error"] } },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });

    const now = Date.now();
    for (const row of rows) {
      const pilotActive = Boolean(row.user.remoteBot?.enabled);
      const deploymentsActive = row.user.deployments.length > 0;
      if ((!pilotActive && !deploymentsActive) || !row.lastSeenAt) continue;

      const lastNotice = notices().get(row.userId) ?? 0;
      if (now - lastNotice < NOTICE_COOLDOWN_MS) continue;

      notices().set(row.userId, now);
      notifyRunnerDown({
        userId: row.userId,
        host: row.host,
        account: row.account,
        lastSeenAt: row.lastSeenAt,
      });
    }
  } catch (error) {
    logWarn("runner/watchdog", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Idempotente: varios route handlers pueden llamarlo sin duplicar el timer. */
export function ensureRunnerWatchdog(): void {
  // Es un timer de proceso: en Vercel no sobrevive entre peticiones. El aviso
  // de runner caído debe moverse a un cron o a un worker.
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") return;
  if (globalForWatchdog.__oryonRunnerWatchdog) return;

  const timer = setInterval(() => {
    void checkRunnerHealth();
  }, CHECK_MS);
  // No debe impedir que el proceso termine durante un build o un test.
  timer.unref?.();
  globalForWatchdog.__oryonRunnerWatchdog = timer;
}
