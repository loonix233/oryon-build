import { createHash } from "node:crypto";

/**
 * Comprobación de contraseñas filtradas con Have I Been Pwned.
 *
 * Se usa k-anonymity: solo se envía al servicio el prefijo de 5 caracteres del
 * SHA-1. El sufijo y el recuento viajan de vuelta, así que HIBP nunca ve la
 * contraseña ni su hash completo. Si el servicio no responde, se deja pasar la
 * contraseña: no es aceptable tumbar el registro por una dependencia externa.
 */

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2_500;
const CACHE_MS = 30 * 60_000;

const cache = new Map<string, { at: number; suffixes: Map<string, number> }>();

function sha1(value: string): string {
  return createHash("sha1").update(value, "utf8").digest("hex").toUpperCase();
}

async function fetchRange(prefix: string): Promise<Map<string, number> | null> {
  const cached = cache.get(prefix);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.suffixes;

  try {
    const response = await fetch(`${RANGE_URL}${prefix}`, {
      headers: {
        // Rellena la respuesta con sufijos falsos: el tamaño no delata el prefijo.
        "Add-Padding": "true",
        "User-Agent": "Oryon-Password-Check/1.0",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const text = await response.text();
    const suffixes = new Map<string, number>();
    for (const line of text.split("\n")) {
      const [suffix, count] = line.trim().split(":");
      if (suffix && count) suffixes.set(suffix.toUpperCase(), Number(count) || 0);
    }
    cache.set(prefix, { at: Date.now(), suffixes });
    return suffixes;
  } catch {
    return null;
  }
}

/** `true` si la contraseña aparece en filtraciones conocidas. */
export async function isBreachedPassword(password: string): Promise<boolean> {
  if (!password) return false;
  // En tests no se sale a la red.
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return false;

  const hash = sha1(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  const suffixes = await fetchRange(prefix);
  if (!suffixes) return false;

  return (suffixes.get(suffix) ?? 0) > 0;
}

/** Error listo para la API, o null si la contraseña es aceptable. */
export async function breachedPasswordError(
  password: string,
): Promise<string | null> {
  return (await isBreachedPassword(password))
    ? "Esa contraseña aparece en filtraciones públicas de datos. Elige otra distinta."
    : null;
}
