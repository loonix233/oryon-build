import { prisma } from "@/lib/db";

/**
 * Reloj de confianza para las cuotas.
 *
 * En la web manda el reloj del servidor. En la app de escritorio el servidor
 * corre en el PC del usuario, así que su reloj no sirve: se contrasta con la
 * hora del servidor de Oryon y se guarda un "máximo visto" (high-water) en la
 * base local. Cambiar la hora del PC no adelanta ni retrasa el reinicio de las
 * cuotas; si no hay conexión, el reloj se queda congelado en el último valor
 * fiable en lugar de aceptar uno manipulado.
 */
const DEFAULT_TIME_URL = "https://oryonai.es/api/time";
const SYNC_TTL_MS = 60_000;
const FAIL_BACKOFF_MS = 5 * 60_000;
const FETCH_TIMEOUT_MS = 2_000;

let cached: { value: number; ttlKey: number } | null = null;
let lastFailureAt = 0;
let inflight: Promise<number> | null = null;
let anchorTableReady = false;

/** Solo la app de escritorio necesita el anclaje: en la web manda el servidor. */
export function isDesktopInstall(): boolean {
  return (
    process.env.ORYON_SINGLE_USER === "true" &&
    (process.env.DATABASE_URL ?? "").startsWith("file:")
  );
}

/**
 * Decide la hora que se usa para las cuotas, sin tocar red ni base de datos.
 *
 * - Con hora del servidor: manda el servidor.
 * - Sin conexión: el último valor fiable guardado (nunca el reloj del PC).
 * - Primera ejecución sin conexión: el reloj local, como último recurso.
 */
export function resolveTrustedNow(input: {
  local: number;
  remote: number | null;
  anchor: number | null;
}): number {
  if (input.remote !== null) return input.remote;
  if (input.anchor !== null && input.anchor > 0) return input.anchor;
  return input.local;
}

async function ensureAnchorTable(): Promise<void> {
  if (anchorTableReady) return;
  await prisma.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS "ClockAnchor" ("id" TEXT NOT NULL PRIMARY KEY, "highWaterMs" INTEGER NOT NULL, "syncedAtMs" INTEGER NOT NULL)',
  );
  anchorTableReady = true;
}

async function readAnchor(): Promise<number | null> {
  try {
    await ensureAnchorTable();
    const rows = await prisma.$queryRawUnsafe<
      Array<{ highWaterMs: number | bigint | string }>
    >('SELECT "highWaterMs" FROM "ClockAnchor" WHERE "id" = ?', "global");
    const raw = rows[0]?.highWaterMs;
    if (raw === undefined || raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

async function writeAnchor(value: number): Promise<void> {
  try {
    await ensureAnchorTable();
    await prisma.$executeRawUnsafe(
      'INSERT INTO "ClockAnchor" ("id", "highWaterMs", "syncedAtMs") VALUES (?, ?, ?) ON CONFLICT("id") DO UPDATE SET "highWaterMs" = excluded."highWaterMs", "syncedAtMs" = excluded."syncedAtMs"',
      "global",
      Math.trunc(value),
      Date.now(),
    );
  } catch {
    // Si la base no acepta el anclaje, la cuota sigue funcionando con el resto.
  }
}

async function fetchRemoteNow(): Promise<number | null> {
  if (lastFailureAt > 0 && Date.now() - lastFailureAt < FAIL_BACKOFF_MS) {
    return null;
  }
  const url = process.env.ORYON_TIME_URL?.trim() || DEFAULT_TIME_URL;
  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as
      | { now?: unknown }
      | null;
    const fromBody = Number(body?.now);
    if (Number.isFinite(fromBody) && fromBody > 1_600_000_000_000) {
      lastFailureAt = 0;
      return fromBody;
    }
    // Cualquier respuesta HTTP trae la hora del servidor en `Date`, también si
    // la ruta todavía no está desplegada.
    const fromHeader = Date.parse(response.headers.get("date") ?? "");
    if (Number.isFinite(fromHeader)) {
      lastFailureAt = 0;
      return fromHeader;
    }
    lastFailureAt = Date.now();
    return null;
  } catch {
    lastFailureAt = Date.now();
    return null;
  }
}

async function computeTrustedNow(): Promise<number> {
  const local = Date.now();
  const anchor = await readAnchor();
  const remote = await fetchRemoteNow();
  const value = resolveTrustedNow({ local, remote, anchor });
  if (value > (anchor ?? 0)) {
    await writeAnchor(value);
  }
  return value;
}

/**
 * Hora fiable para calcular la ventana de cuotas.
 *
 * En Vercel es el reloj del servidor. En escritorio se sincroniza con
 * `ORYON_TIME_URL` (por defecto `https://oryonai.es/api/time`) como mucho una
 * vez por minuto; los fallos se recuerdan cinco minutos para no penalizar cada
 * petición cuando no hay red.
 */
export async function trustedNow(): Promise<Date> {
  if (!isDesktopInstall()) return new Date();

  if (cached && performance.now() - cached.ttlKey < SYNC_TTL_MS) {
    return new Date(cached.value);
  }

  if (inflight) return new Date(await inflight);

  inflight = computeTrustedNow()
    .then((value) => {
      cached = { value, ttlKey: performance.now() };
      return value;
    })
    .catch(() => cached?.value ?? Date.now())
    .finally(() => {
      inflight = null;
    });

  return new Date(await inflight);
}
