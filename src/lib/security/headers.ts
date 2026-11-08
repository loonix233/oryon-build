/**
 * Cabeceras de seguridad de la aplicación.
 *
 * Se aplican en dos sitios:
 * - `next.config.ts` para las cabeceras estáticas que no dependen de la petición.
 * - `src/proxy.ts` para CSP, HSTS y `Cache-Control`, que sí dependen del protocolo
 *   y del entorno (desarrollo vs producción).
 *
 * Sobre CSP: la app usa Cache Components/PPR. Una CSP estricta basada en nonce
 * es incompatible con el shell estático de PPR (Next lo documenta así), por eso
 * se usa `'unsafe-inline'` solo para scripts y estilos, pero se bloquean
 * `script-src-attr` (handlers inline), objetos, frames, bases y formularios
 * externos. Si algún día se desactiva PPR, se puede pasar a nonce sin tocar el
 * resto de la política.
 */

export const STATIC_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
] as const;

export const HSTS_HEADER =
  "max-age=63072000; includeSubDomains; preload";

export interface CspOptions {
  /** En desarrollo React/Next necesitan eval y el HMR usa WebSockets. */
  dev?: boolean;
  /** Solo en HTTPS: en HTTP local/escritorio no debe forzar upgrades. */
  https?: boolean;
}

/**
 * Construye la CSP. `connect-src` solo permite el propio origen y el WebSocket
 * público de Binance que usa el dashboard; el resto de datos de mercado pasa
 * por nuestras API routes.
 */
export function buildCsp({ dev = false, https = false }: CspOptions = {}): string {
  const scriptSrc = dev
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";
  const connectSrc = dev
    ? "'self' ws: wss:"
    : "'self' wss://stream.binance.com:9443";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    dev ? "frame-src 'self'" : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    !dev && https ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");
}
