/**
 * Clave compartida del consentimiento de cookies.
 *
 * Subir la versión vuelve a mostrar el aviso a todo el mundo una vez. La v3
 * añade la lectura obligatoria de las políticas antes de aceptar.
 */
export const CONSENT_KEY = "oryon-cookie-consent-v3";

/** Claves de versiones anteriores que se limpian al cargar el aviso. */
export const LEGACY_CONSENT_KEYS = [
  "oryon-cookie-consent-v2",
  "oryon-cookie-consent-v1",
];
