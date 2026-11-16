/**
 * Clave compartida del consentimiento de cookies.
 *
 * Subir la versión vuelve a mostrar el aviso a todo el mundo una vez. La v3
 * añade la lectura obligatoria de las políticas antes de aceptar.
 */
export const CONSENT_KEY = "oryon-cookie-consent-v3";

/**
 * Copia en cookie del consentimiento.
 *
 * La app de escritorio sirve la interfaz desde `127.0.0.1` con un puerto
 * distinto en cada arranque. `localStorage` está separado por puerto, así que
 * la elección se perdía y el aviso volvía a salir siempre. Las cookies no
 * distinguen por puerto: esta copia mantiene la decisión entre aperturas.
 */
export const CONSENT_COOKIE = "oryon_cookie_consent";
const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;

/** Claves de versiones anteriores que se limpian al cargar el aviso. */
export const LEGACY_CONSENT_KEYS = [
  "oryon-cookie-consent-v2",
  "oryon-cookie-consent-v1",
];

function readConsentCookie(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${CONSENT_COOKIE}=`;
  const entry = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(prefix.length));
  } catch {
    return null;
  }
}

/** Devuelve el JSON guardado, primero en localStorage y luego en la cookie. */
export function readConsentRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    if (stored) return stored;
  } catch {
    // Almacenamiento bloqueado: se usa la cookie.
  }
  return readConsentCookie();
}

/** Guarda el consentimiento en localStorage y en una cookie de un año. */
export function writeConsentRaw(raw: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_KEY, raw);
  } catch {
    // La cookie sigue guardando la decisión.
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(raw)}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
}
