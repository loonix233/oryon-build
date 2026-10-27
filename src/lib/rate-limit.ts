/**
 * Límite de peticiones para los cálculos públicos.
 *
 * Es un tope en memoria por IP y grupo de rutas: frena un bucle torpe o una
 * pestaña descontrolada, no un ataque distribuido. Cada instancia lleva su
 * propia cuenta y la IP se toma de `x-forwarded-for`, así que en producción
 * conviene poner delante un limitador compartido (proxy, CDN o WAF).
 */
export type CalculationGroup = "backtest" | "optimize";

const LIMITS: Record<CalculationGroup, { limit: number; windowMs: number }> = {
  // Cada backtest lanza además su walk-forward: 40 deja unas 20 tandas.
  backtest: { limit: 40, windowMs: 60_000 },
  // Optimizar y dibujar el mapa mueven rejillas enteras por petición.
  optimize: { limit: 10, windowMs: 60_000 },
};

const MAX_TRACKED_CLIENTS = 2_000;
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Segundos hasta que se libere una plaza; 0 si la petición pasa. */
  retryAfterSeconds: number;
}

/**
 * Ventana deslizante: guarda las marcas de tiempo que aún cuentan y decide con
 * ellas. `now` se inyecta para poder probarlo sin esperar.
 */
export function checkRateLimit(
  key: string,
  {
    limit,
    windowMs,
    now = Date.now(),
  }: { limit: number; windowMs: number; now?: number },
): RateLimitResult {
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) ?? []).filter((time) => time > cutoff);

  if (recent.length >= limit) {
    const freeing = recent[recent.length - limit];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((freeing + windowMs - now) / 1000),
    );

    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size >= MAX_TRACKED_CLIENTS) {
    for (const [storedKey, times] of buckets) {
      if (times[times.length - 1] <= cutoff) buckets.delete(storedKey);
    }
  }

  return {
    allowed: true,
    remaining: limit - recent.length,
    retryAfterSeconds: 0,
  };
}

/** IP del cliente tal y como la ve el proxy; en local todo cae en «local». */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0];
  const real = request.headers.get("x-real-ip");

  return forwarded?.trim() || real?.trim() || "local";
}

/**
 * Devuelve la respuesta 429 si el cliente ha agotado su cupo, o null si puede
 * seguir. Se llama al principio del handler, antes de leer el cuerpo.
 */
export function limitCalculation(
  request: Request,
  group: CalculationGroup,
): Response | null {
  const result = checkRateLimit(`${group}:${clientKey(request)}`, LIMITS[group]);

  if (result.allowed) return null;

  return Response.json(
    {
      ok: false,
      error: `Has lanzado muchos cálculos seguidos. Espera ${result.retryAfterSeconds} s y vuelve a intentarlo.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    },
  );
}

/** Solo para tests: vacía las cuentas en memoria. */
export function resetRateLimits() {
  buckets.clear();
}

/**
 * Tope para los correos de verificación y recuperación: 5 por IP cada 15
 * minutos. Evita usar Oryon como lanzadera de correo si algún día se publica.
 */
export function limitEmailRequests(request: Request): Response | null {
  const result = checkRateLimit(`email:${clientKey(request)}`, {
    limit: 5,
    windowMs: 15 * 60_000,
  });

  if (result.allowed) return null;

  return Response.json(
    {
      ok: false,
      error: `Has pedido demasiados correos. Espera ${result.retryAfterSeconds} s y vuelve a intentarlo.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    },
  );
}
