import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Cola de cálculos pesados.
 *
 * Backtest, walk-forward, optimización y sensibilidad consumen CPU de forma
 * intensiva. Este limitador mantiene como máximo N trabajos activos por proceso
 * y encola el resto; si la cola se llena o un trabajo espera demasiado,
 * responde 503 con `Retry-After` en vez de tumbar el servidor.
 *
 * Es una cola en proceso (suficiente para la app de escritorio y para no
 * saturar una instancia). Para varias instancias haría falta una cola durable
 * (BullMQ/Redis); el diseño deja el punto de entrada aislado en `heavyQueue`.
 */
export class QueueFullError extends Error {
  readonly code = "queue_full";
  constructor(message = "La cola de cálculos está llena.") {
    super(message);
    this.name = "QueueFullError";
  }
}

export class QueueTimeoutError extends Error {
  readonly code = "queue_timeout";
  constructor(message = "El cálculo ha esperado demasiado en la cola.") {
    super(message);
    this.name = "QueueTimeoutError";
  }
}

export interface HeavyQueueOptions {
  maxConcurrent: number;
  maxQueued: number;
  timeoutMs: number;
}

export interface HeavyQueueStats {
  active: number;
  queued: number;
  maxConcurrent: number;
}

interface Waiter {
  resolve: (release: () => void) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

function clamp(value: number, min: number, max: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function durableQueueEnabled(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  return (
    (process.env.VERCEL === "1" ||
      process.env.ORYON_SHARED_HEAVY_QUEUE === "1") &&
    (url.startsWith("postgres://") || url.startsWith("postgresql://"))
  );
}

/**
 * Toma una plaza en la tabla `HeavyQueueSlot`. La reserva caduca para que un
 * proceso que muera no bloquee la cola para siempre.
 */
async function acquireDurableSlot(
  maxConcurrent: number,
  leaseMs: number,
  waitMs: number,
): Promise<() => Promise<void>> {
  const owner = randomUUID();
  const deadline = Date.now() + waitMs;

  do {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + leaseMs);

    await prisma.heavyQueueSlot
      .deleteMany({ where: { expiresAt: { lt: now } } })
      .catch(() => undefined);

    for (let slot = 1; slot <= maxConcurrent; slot += 1) {
      const rows = await prisma.$queryRaw<Array<{ slot: number }>>(
        Prisma.sql`
          INSERT INTO "HeavyQueueSlot" ("slot", "owner", "expiresAt", "updatedAt")
          VALUES (${slot}, ${owner}, ${expiresAt}, ${now})
          ON CONFLICT ("slot") DO UPDATE SET
            "owner" = EXCLUDED."owner",
            "expiresAt" = EXCLUDED."expiresAt",
            "updatedAt" = EXCLUDED."updatedAt"
          WHERE "HeavyQueueSlot"."expiresAt" <= ${now}
          RETURNING "slot"
        `,
      );

      if (rows.length > 0) {
        return async () => {
          await prisma.heavyQueueSlot
            .deleteMany({ where: { slot, owner } })
            .catch(() => undefined);
        };
      }
    }

    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  } while (Date.now() < deadline);

  throw new QueueTimeoutError(
    "No hay una plaza libre para el cálculo. Prueba de nuevo en unos segundos.",
  );
}

export function createHeavyQueue(options: Partial<HeavyQueueOptions> = {}) {
  const maxConcurrent = clamp(options.maxConcurrent ?? 2, 1, 8, 2);
  const maxQueued = clamp(options.maxQueued ?? 20, 0, 1_000, 20);
  const timeoutMs = clamp(options.timeoutMs ?? 30_000, 1_000, 300_000, 30_000);
  const leaseMs = clamp(
    Number(process.env.ORYON_HEAVY_LEASE_MS ?? "120000"),
    10_000,
    600_000,
    120_000,
  );
  const durableWaitMs = clamp(
    Number(process.env.ORYON_HEAVY_QUEUE_WAIT_MS ?? "5000"),
    0,
    20_000,
    5_000,
  );

  let active = 0;
  const waiting: Waiter[] = [];

  const release = () => {
    active = Math.max(0, active - 1);
    const next = waiting.shift();
    if (!next) return;
    clearTimeout(next.timer);
    active += 1;
    next.resolve(release);
  };

  const acquire = (): Promise<() => void> => {
    if (active < maxConcurrent) {
      active += 1;
      return Promise.resolve(release);
    }

    if (waiting.length >= maxQueued) {
      return Promise.reject(new QueueFullError());
    }

    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = waiting.indexOf(waiter);
          if (index >= 0) waiting.splice(index, 1);
          reject(new QueueTimeoutError());
        }, timeoutMs),
      };
      waiting.push(waiter);
    });
  };

  return {
    async run<T>(work: () => Promise<T> | T): Promise<T> {
      if (durableQueueEnabled()) {
        let releaseDurable: (() => Promise<void>) | null = null;
        try {
          releaseDurable = await acquireDurableSlot(
            maxConcurrent,
            leaseMs,
            durableWaitMs,
          );
        } catch (error) {
          if (
            error instanceof QueueFullError ||
            error instanceof QueueTimeoutError
          ) {
            throw error;
          }
          console.error(
            "[heavy-queue] Postgres no disponible; uso cola local",
            error,
          );
        }

        if (releaseDurable) {
          try {
            return await work();
          } finally {
            await releaseDurable();
          }
        }
      }

      const releaseSlot = await acquire();
      try {
        return await work();
      } finally {
        releaseSlot();
      }
    },
    stats(): HeavyQueueStats {
      return { active, queued: waiting.length, maxConcurrent };
    },
  };
}

export const heavyQueue = createHeavyQueue({
  maxConcurrent: Number(process.env.ORYON_HEAVY_CONCURRENCY ?? "2"),
  maxQueued: Number(process.env.ORYON_HEAVY_QUEUE_MAX ?? "20"),
  timeoutMs: Number(process.env.ORYON_HEAVY_QUEUE_TIMEOUT_MS ?? "30000"),
});

/** Convierte un fallo de cola en 503; devuelve null si es otro error. */
export function queueErrorResponse(error: unknown): Response | null {
  if (error instanceof QueueFullError) {
    return Response.json(
      {
        ok: false,
        error:
          "Hay demasiados cálculos en marcha. Espera unos segundos y vuelve a intentarlo.",
        code: error.code,
      },
      { status: 503, headers: { "Retry-After": "5" } },
    );
  }

  if (error instanceof QueueTimeoutError) {
    return Response.json(
      {
        ok: false,
        error:
          "El cálculo ha esperado demasiado. Prueba con menos velas o vuelve más tarde.",
        code: error.code,
      },
      { status: 503, headers: { "Retry-After": "10" } },
    );
  }

  return null;
}
