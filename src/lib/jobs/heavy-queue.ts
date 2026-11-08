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

export function createHeavyQueue(options: Partial<HeavyQueueOptions> = {}) {
  const maxConcurrent = clamp(options.maxConcurrent ?? 2, 1, 8, 2);
  const maxQueued = clamp(options.maxQueued ?? 20, 0, 1_000, 20);
  const timeoutMs = clamp(options.timeoutMs ?? 30_000, 1_000, 300_000, 30_000);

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
