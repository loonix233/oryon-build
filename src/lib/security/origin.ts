/**
 * Comprobación de origen para peticiones que cambian estado.
 *
 * `SameSite=Lax` ya frena la mayoría de CSRF, pero esta comprobación añade una
 * segunda barrera independiente de la cookie: un navegador que envía `Origin`
 * debe venir del mismo sitio (o de un origen permitido explícitamente).
 *
 * Los clientes sin navegador (runner de MT5, scripts, curl) no envían `Origin`
 * ni `Sec-Fetch-Site`; se permiten para no romper la integración del PC.
 */

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isMutatingMethod(method: string): boolean {
  return MUTATING_METHODS.has(method.toUpperCase());
}

function addOrigin(set: Set<string>, value: string | undefined | null): void {
  const raw = value?.trim();
  if (!raw) return;
  try {
    set.add(new URL(raw).origin);
  } catch {
    // Un valor mal formado no debe ampliar la lista de orígenes.
  }
}

/**
 * Orígenes aceptados para esta petición.
 *
 * - El origen real de la petición.
 * - `ORYON_APP_URL` (producción).
 * - `ORYON_OFFICE_ORIGIN` (si la oficina virtual se sirve desde otro dominio).
 * - `ORYON_ALLOWED_ORIGINS` (lista separada por comas, para casos puntuales).
 * - En desarrollo, el Vite de la oficina en :3001 y localhost/127.0.0.1.
 */
export function allowedOrigins(request: Request): Set<string> {
  const origins = new Set<string>();
  addOrigin(origins, request.url);
  addOrigin(origins, process.env.ORYON_APP_URL);
  addOrigin(origins, process.env.ORYON_OFFICE_ORIGIN);

  for (const extra of (process.env.ORYON_ALLOWED_ORIGINS ?? "").split(",")) {
    addOrigin(origins, extra);
  }

  // Detrás de un proxy, `request.url` puede ser el host interno. Estas
  // cabeceras las pone el proxy de confianza (Vercel, Nginx, Caddy…).
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0];
  const host = forwardedHost?.trim() || request.headers.get("host")?.trim();
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (new URL(request.url).protocol === "https:" ? "https" : "http");
  if (host) addOrigin(origins, `${proto}://${host}`);

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
    origins.add("http://localhost:3001");
    origins.add("http://127.0.0.1:3001");
  }

  return origins;
}

/**
 * Devuelve true si la petición viene de un origen de confianza.
 *
 * - `Origin` presente: debe coincidir exactamente con un origen permitido.
 * - `Origin` ausente y `Sec-Fetch-Site` presente: debe ser `same-origin` o `none`.
 * - Ambos ausentes: cliente no navegador (runner, curl, servidor).
 */
export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (!origin) {
    if (!fetchSite) return true;
    return fetchSite === "same-origin" || fetchSite === "none";
  }

  if (origin === "null") return false;

  let normalized: string;
  try {
    normalized = new URL(origin).origin;
  } catch {
    return false;
  }

  return allowedOrigins(request).has(normalized);
}
