/**
 * Límite de peticiones.
 *
 * Hay dos modos:
 * - **Compartido** (producción): usa Upstash Redis por REST si defines
 *   `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (también valen
 *   `KV_REST_API_URL`/`KV_REST_API_TOKEN` de Vercel KV). La ventana deslizante
 *   se implementa con un script Lua atómico.
 * - **Local**: si no hay Redis, usa una ventana deslizante en memoria. Es un
 *   freno por instancia, suficiente para desarrollo y para no dejar la app sin
 *   protección si Redis falla.
 *
 * La IP se toma de `x-forwarded-for`/`x-real-ip`; en producción debe haber un
 * proxy de confianza delante (Vercel, Nginx, Caddy…).
 */
import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type CalculationGroup = "backtest" | "optimize";

const LIMITS: Record<CalculationGroup, { limit: number; windowMs: number }> = {
  // Cada backtest lanza además su walk-forward: 40 deja unas 20 tandas.
  backtest: { limit: 40, windowMs: 60_000 },
  // Optimizar y dibujar el mapa mueven rejillas enteras por petición.
  optimize: { limit: 10, windowMs: 60_000 },
};

const MAX_TRACKED_CLIENTS = 2_000;
const REDIS_TIMEOUT_MS = 1_500;
const REDIS_PREFIX = "oryon:rl:";

const REDIS_URL = (
  process.env.UPSTASH_REDIS_REST_URL ??
  process.env.KV_REST_API_URL ??
  process.env.ORYON_REDIS_REST_URL ??
  ""
).trim();
const REDIS_TOKEN = (
  process.env.UPSTASH_REDIS_REST_TOKEN ??
  process.env.KV_REST_API_TOKEN ??
  process.env.ORYON_REDIS_REST_TOKEN ??
  ""
).trim();

const buckets = new Map<string, number[]>();
const blocks = new Map<string, number>();
const violations = new Map<string, { count: number; resetAt: number }>();

/**
 * Ventana deslizante atómica en Redis:
 * - limpia las marcas fuera de la ventana;
 * - si ya hay `limit`, calcula cuánto falta para liberar la más antigua;
 * - si no, añade la marca y renueva el TTL.
 */
const WINDOW_SCRIPT = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local member = ARGV[4]
local cutoff = now - window
redis.call('ZREMRANGEBYSCORE', key, '-inf', cutoff)
local count = redis.call('ZCARD', key)
if count >= limit then
  local first = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local retry = 1
  if first[2] then
    retry = math.max(1, math.ceil((tonumber(first[2]) + window - now) / 1000))
  end
  redis.call('PEXPIRE', key, window)
  return {0, 0, retry}
end
redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1, 0}
`;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Segundos hasta que se libere una plaza; 0 si la petición pasa. */
  retryAfterSeconds: number;
}

export function hasSharedRateLimit(): boolean {
  return REDIS_URL.length > 0 && REDIS_TOKEN.length > 0;
}

/**
 * En Vercel no hay Redis, pero sí Postgres. Para no dejar los límites en
 * memoria por instancia, se usa una tabla pequeña como ventana compartida.
 * En escritorio/tests se mantiene la memoria: no hay ventaja en consultar
 * SQLite para un único proceso.
 */
function hasDurableRateLimit(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  return (
    !hasSharedRateLimit() &&
    (process.env.VERCEL === "1" ||
      process.env.ORYON_SHARED_RATE_LIMIT === "1") &&
    (url.startsWith("postgres://") || url.startsWith("postgresql://"))
  );
}

let durableOps = 0;

async function cleanupDurable(now: Date): Promise<void> {
  durableOps += 1;
  if (durableOps % 100 !== 0) return;
  await prisma.rateLimitEntry
    .deleteMany({ where: { expiresAt: { lt: now } } })
    .catch(() => undefined);
}

async function durableTakeWindow(
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<RateLimitResult> {
  const nowDate = new Date(now);
  const expiresAt = new Date(now + windowMs);
  const rows = await prisma.$queryRaw<
    Array<{ count: number; expiresAt: Date | string }>
  >(
    Prisma.sql`
      INSERT INTO "RateLimitEntry" ("key", "count", "expiresAt", "updatedAt")
      VALUES (${`window:${key}`}, 1, ${expiresAt}, ${nowDate})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitEntry"."expiresAt" <= ${nowDate} THEN 1
          ELSE "RateLimitEntry"."count" + 1
        END,
        "expiresAt" = CASE
          WHEN "RateLimitEntry"."expiresAt" <= ${nowDate} THEN ${expiresAt}
          ELSE "RateLimitEntry"."expiresAt"
        END,
        "updatedAt" = ${nowDate}
      RETURNING "count", "expiresAt"
    `,
  );

  await cleanupDurable(nowDate);

  const row = rows[0];
  if (!row) {
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  const count = Number(row.count);
  const expiresMs =
    row.expiresAt instanceof Date
      ? row.expiresAt.getTime()
      : new Date(row.expiresAt).getTime();
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((expiresMs - now) / 1000),
  );
  if (count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return {
    allowed: true,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: 0,
  };
}

async function durableBlockedFor(key: string): Promise<number> {
  const entry = await prisma.rateLimitEntry.findUnique({
    where: { key: `block:${key}` },
    select: { expiresAt: true },
  });
  if (!entry) return 0;
  const remaining = entry.expiresAt.getTime() - Date.now();
  return remaining > 0 ? Math.max(1, Math.ceil(remaining / 1000)) : 0;
}

async function durableSetBlock(key: string, durationMs: number): Promise<void> {
  const expiresAt = new Date(Date.now() + durationMs);
  await prisma.rateLimitEntry.upsert({
    where: { key: `block:${key}` },
    create: { key: `block:${key}`, count: 0, expiresAt },
    update: { count: 0, expiresAt },
  });
}

async function durableIncrementViolation(
  key: string,
  ttlMs: number,
): Promise<number> {
  const nowDate = new Date();
  const expiresAt = new Date(nowDate.getTime() + ttlMs);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>(
    Prisma.sql`
      INSERT INTO "RateLimitEntry" ("key", "count", "expiresAt", "updatedAt")
      VALUES (${`violation:${key}`}, 1, ${expiresAt}, ${nowDate})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitEntry"."expiresAt" <= ${nowDate} THEN 1
          ELSE "RateLimitEntry"."count" + 1
        END,
        "expiresAt" = CASE
          WHEN "RateLimitEntry"."expiresAt" <= ${nowDate} THEN ${expiresAt}
          ELSE "RateLimitEntry"."expiresAt"
        END,
        "updatedAt" = ${nowDate}
      RETURNING "count"
    `,
  );
  await cleanupDurable(nowDate);
  return Number(rows[0]?.count ?? 1);
}

async function durableClearKey(keys: string[]): Promise<void> {
  const all = keys.flatMap((key) => [
    `window:${key}`,
    `block:${key}`,
    `violation:${key}`,
  ]);
  await prisma.rateLimitEntry
    .deleteMany({ where: { key: { in: all } } })
    .catch(() => undefined);
}

/**
 * Ventana deslizante en memoria. `now` se inyecta para poder probarla sin
 * esperar.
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

/** Hash estable para no guardar correos en claro en Redis o en memoria. */
export function emailKey(email: string): string {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 32);
}

function memoryBlockedFor(key: string): number {
  const until = blocks.get(key) ?? 0;
  const now = Date.now();
  if (until <= now) {
    blocks.delete(key);
    return 0;
  }
  return Math.max(1, Math.ceil((until - now) / 1000));
}

function memoryViolation(key: string, ttlMs: number): number {
  const now = Date.now();
  const current = violations.get(key);
  if (!current || current.resetAt <= now) {
    violations.set(key, { count: 1, resetAt: now + ttlMs });
    return 1;
  }
  current.count += 1;
  return current.count;
}

async function redisCommand(command: unknown[]): Promise<unknown> {
  if (!hasSharedRateLimit()) throw new Error("Redis no configurado");

  const response = await fetch(REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });

  const payload = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: string }
    | null;

  if (!response.ok || !payload || payload.error) {
    throw new Error(payload?.error ?? `Redis HTTP ${response.status}`);
  }

  return payload.result;
}

/**
 * Consume una plaza de la ventana. Si Redis está configurado, la cuenta es
 * compartida entre instancias; si falla, cae a memoria y no deja la app abierta.
 */
export async function takeWindow(
  key: string,
  options: { limit: number; windowMs: number; now?: number },
): Promise<RateLimitResult> {
  const { limit, windowMs, now = Date.now() } = options;

  if (!hasSharedRateLimit()) {
    if (hasDurableRateLimit()) {
      try {
        return await durableTakeWindow(key, limit, windowMs, now);
      } catch (error) {
        console.error(
          "[rate-limit] Postgres no disponible; uso memoria local",
          error,
        );
      }
    }
    return checkRateLimit(key, options);
  }

  try {
    const raw = await redisCommand([
      "EVAL",
      WINDOW_SCRIPT,
      "1",
      `${REDIS_PREFIX}${key}`,
      String(limit),
      String(windowMs),
      String(now),
      randomUUID(),
    ]);

    if (!Array.isArray(raw)) throw new Error("Respuesta de Redis no válida");

    const [allowed, remaining, retry] = raw.map(Number);
    return {
      allowed: allowed === 1,
      remaining: Number.isFinite(remaining) ? remaining : 0,
      retryAfterSeconds:
        Number.isFinite(retry) && retry > 0 ? Math.ceil(retry) : 0,
    };
  } catch (error) {
    console.error("[rate-limit] Redis no disponible; uso memoria local", error);
    return checkRateLimit(key, options);
  }
}

/** Segundos que quedan de bloqueo para una clave; 0 si no está bloqueada. */
export async function blockedFor(key: string): Promise<number> {
  if (!hasSharedRateLimit()) {
    if (hasDurableRateLimit()) {
      try {
        return await durableBlockedFor(key);
      } catch (error) {
        console.error(
          "[rate-limit] Postgres no disponible; uso memoria local",
          error,
        );
      }
    }
    return memoryBlockedFor(key);
  }

  try {
    const raw = await redisCommand(["GET", `${REDIS_PREFIX}block:${key}`]);
    const until = Number(raw);
    if (!Number.isFinite(until)) return 0;
    return until > Date.now()
      ? Math.max(1, Math.ceil((until - Date.now()) / 1000))
      : 0;
  } catch (error) {
    console.error("[rate-limit] Redis no disponible; uso memoria local", error);
    return memoryBlockedFor(key);
  }
}

/** Bloquea una clave durante `durationMs` (bloqueo progresivo de auth). */
export async function setBlock(key: string, durationMs: number): Promise<void> {
  const until = Date.now() + durationMs;

  if (!hasSharedRateLimit()) {
    if (hasDurableRateLimit()) {
      try {
        await durableSetBlock(key, durationMs);
        return;
      } catch (error) {
        console.error(
          "[rate-limit] Postgres no disponible; uso memoria local",
          error,
        );
      }
    }
    blocks.set(key, until);
    return;
  }

  try {
    await redisCommand([
      "SET",
      `${REDIS_PREFIX}block:${key}`,
      String(until),
      "PX",
      String(durationMs),
    ]);
  } catch (error) {
    console.error("[rate-limit] Redis no disponible; uso memoria local", error);
    blocks.set(key, until);
  }
}

/** Incrementa el contador de reincidencias (para escalar el bloqueo). */
export async function incrementViolation(
  key: string,
  ttlMs: number,
): Promise<number> {
  if (!hasSharedRateLimit()) {
    if (hasDurableRateLimit()) {
      try {
        return await durableIncrementViolation(key, ttlMs);
      } catch (error) {
        console.error(
          "[rate-limit] Postgres no disponible; uso memoria local",
          error,
        );
      }
    }
    return memoryViolation(key, ttlMs);
  }

  try {
    const raw = await redisCommand(["INCR", `${REDIS_PREFIX}violation:${key}`]);
    const count = Number(raw);
    if (!Number.isFinite(count)) throw new Error("Respuesta de Redis no válida");
    if (count === 1) {
      await redisCommand([
        "PEXPIRE",
        `${REDIS_PREFIX}violation:${key}`,
        String(ttlMs),
      ]);
    }
    return count;
  } catch (error) {
    console.error("[rate-limit] Redis no disponible; uso memoria local", error);
    return memoryViolation(key, ttlMs);
  }
}

/** Borra ventana, bloqueo y reincidencias de una o varias claves. */
export async function clearKey(...keys: string[]): Promise<void> {
  for (const key of keys) {
    buckets.delete(key);
    blocks.delete(key);
    violations.delete(key);
  }

  if (!hasSharedRateLimit()) {
    if (hasDurableRateLimit()) {
      await durableClearKey(keys).catch(() => undefined);
    }
    return;
  }

  try {
    const redisKeys = keys.flatMap((key) => [
      `${REDIS_PREFIX}${key}`,
      `${REDIS_PREFIX}block:${key}`,
      `${REDIS_PREFIX}violation:${key}`,
    ]);
    await redisCommand(["DEL", ...redisKeys]);
  } catch (error) {
    console.error("[rate-limit] Redis no disponible al limpiar claves", error);
  }
}

/** Respuesta 429 uniforme, sin filtrar si una cuenta existe o no. */
export function tooManyResponse(
  retryAfterSeconds: number,
  message = "Demasiados intentos. Espera un momento y vuelve a intentarlo.",
): Response {
  return Response.json(
    { ok: false, error: message },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))),
        "Cache-Control": "no-store",
      },
    },
  );
}

/**
 * Devuelve la respuesta 429 si el cliente ha agotado su cupo, o null si puede
 * seguir. Se llama al principio del handler, antes de leer el cuerpo.
 */
export async function limitCalculation(
  request: Request,
  group: CalculationGroup,
): Promise<Response | null> {
  const result = await takeWindow(`${group}:${clientKey(request)}`, LIMITS[group]);

  if (result.allowed) return null;

  return tooManyResponse(
    result.retryAfterSeconds,
    `Has lanzado muchos cálculos seguidos. Espera ${result.retryAfterSeconds} s y vuelve a intentarlo.`,
  );
}

/** Solo para tests: vacía las cuentas en memoria. */
export function resetRateLimits() {
  buckets.clear();
  blocks.clear();
  violations.clear();
}

/**
 * Tope para los correos de verificación y recuperación: 5 por IP cada 15
 * minutos. Evita usar Oryon como lanzadera de correo si algún día se publica.
 */
export async function limitEmailRequests(
  request: Request,
): Promise<Response | null> {
  const result = await takeWindow(`email:${clientKey(request)}`, {
    limit: 5,
    windowMs: 15 * 60_000,
  });

  if (result.allowed) return null;

  return tooManyResponse(
    result.retryAfterSeconds,
    `Has pedido demasiados correos. Espera ${result.retryAfterSeconds} s y vuelve a intentarlo.`,
  );
}

/** Límite genérico por IP para acciones públicas o de bajo coste. */
export async function limitIpAction(
  request: Request,
  group: string,
  limit: number,
  windowMs: number,
  message?: string,
): Promise<Response | null> {
  const result = await takeWindow(`${group}:${clientKey(request)}`, {
    limit,
    windowMs,
  });
  return result.allowed ? null : tooManyResponse(result.retryAfterSeconds, message);
}

/** Límite genérico por usuario autenticado (IA, correo, Telegram, etc.). */
export async function limitUserAction(
  userId: string,
  group: string,
  limit: number,
  windowMs: number,
  message?: string,
): Promise<Response | null> {
  const result = await takeWindow(`${group}:user:${userId}`, {
    limit,
    windowMs,
  });
  return result.allowed ? null : tooManyResponse(result.retryAfterSeconds, message);
}
