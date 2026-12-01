import { NextResponse, type NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { buildCsp, HSTS_HEADER, STATIC_SECURITY_HEADERS } from "@/lib/security/headers";
import { isMutatingMethod, isTrustedOrigin } from "@/lib/security/origin";

/**
 * Comprobación optimista de sesión, antes de renderizar.
 *
 * Solo mira si la cookie existe: es rápida y evita renderizar la app a quien
 * no ha iniciado sesión. La validación real (sesión en base de datos y
 * propiedad de cada dato) se hace en páginas y Route Handlers.
 *
 * Además aplica:
 * - comprobación de `Origin` en mutaciones (segunda barrera contra CSRF);
 * - cabeceras de seguridad y CSP;
 * - HSTS cuando la petición llega por HTTPS;
 * - `Cache-Control: no-store` en las respuestas de API.
 *
 * La entrada, el laboratorio y los cálculos (backtest, robustez y
 * optimización) son públicos: se puede probar el motor sin cuenta. Guardar
 * estrategias, usar la IA, ver el historial y operar siguen cerrados.
 */
const SESSION_COOKIE = "oryon_session";
const PUBLIC_PAGES = new Set([
  "/",
  "/lab",
  "/empezar",
  "/descargar",
  "/biblioteca",
  "/aprender",
  "/legal",
  "/glosario",
  "/comparativas",
  "/blog",
  "/confianza",
  "/estado",
  "/seguridad",
  "/docs",
  "/precios",
  "/offline",
  "/login",
  "/register",
  "/recuperar",
  "/verificar",
  "/contacto",
]);
const PUBLIC_PREFIXES = [
  "/recuperar/",
  "/s/",
  "/biblioteca/",
  "/u/",
  "/legal/",
  "/mercados/",
  "/temporalidades/",
  "/tipos/",
  "/comparativas/",
  "/blog/",
  // Instaladores y latest.yml: los descarga cualquiera, con o sin sesión,
  // incluidos los clientes de electron-updater.
  "/downloads/",
];
/** Archivos que el navegador pide antes de tener sesión (PWA). */
const PUBLIC_FILES = new Set(["/manifest.webmanifest", "/sw.js"]);
/**
 * El PC no trae cookie de sesión: se identifica con su token de ejecutor.
 * Estas rutas comprueban ese token por dentro; `redeem` valida un código
 * temporal porque todavía no hay token.
 */
const RUNNER_PUBLIC = new Set([
  "/api/runner/pull",
  "/api/runner/report",
  "/api/runner/quota",
  "/api/runner/pair/redeem",
  "/api/mail/relay",
]);
const PUBLIC_API = new Set([
  "/api/auth/login",
  "/api/auth/register",
  // Aún no hay cookie: la sesión nace justo después de validar el código.
  "/api/auth/two-factor/verify",
  "/api/auth/desktop",
  "/api/auth/logout",
  "/api/auth/verify-email",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/backtest",
  "/api/demo",
  "/api/og",
  "/api/monitors/run",
  "/api/alerts/run",
  "/api/status",
  "/api/billing/webhook",
  "/api/walkforward",
  "/api/optimize",
  "/api/optimize/walkforward",
  "/api/optimize/sensitivity",
  "/api/contact",
  "/api/library",
  // Reloj del servidor: lo consulta la app de escritorio sin sesión para anclar
  // las cuotas. Solo devuelve la hora, no hay datos de usuarios.
  "/api/time",
]);
/**
 * La oficina virtual es una app aparte (Vite, otro puerto). Sus rutas se
 * autorizan dentro del Route Handler: lecturas públicas y IA con sesión o
 * `ORYON_OFFICE_TOKEN`. Así el proxy no la corta antes de tiempo.
 */
const PUBLIC_API_PREFIXES = [
  "/api/integrations/tradingview/",
  "/api/office/",
  "/api/shares/",
  "/api/library/",
];

/**
 * Freno global por IP para toda la API.
 *
 * Es una ventana fija en memoria: cada instancia lleva su propia cuenta y sirve
 * como primera barrera contra floods. Los límites finos por acción (login,
 * backtests, IA…) siguen usando Redis/Postgres compartidos.
 */
const API_FLOOD_LIMIT = 300;
const API_FLOOD_WINDOW_MS = 60_000;
const apiFlood = new Map<string, { count: number; resetAt: number }>();

function apiFloodBlocked(request: NextRequest): { retryAfter: number } | null {
  const ip = (
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    request.headers.get("x-real-ip") ??
    "local"
  ).trim();
  const now = Date.now();
  const entry = apiFlood.get(ip);

  if (!entry || entry.resetAt <= now) {
    apiFlood.set(ip, { count: 1, resetAt: now + API_FLOOD_WINDOW_MS });
    if (apiFlood.size > 5_000) {
      for (const [key, value] of apiFlood) {
        if (value.resetAt <= now) apiFlood.delete(key);
      }
    }
    return null;
  }

  entry.count += 1;
  if (entry.count <= API_FLOOD_LIMIT) return null;
  return { retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
}

export function proxy(request: NextRequest) {
  return withSecurityHeaders(request, routeRequest(request));
}

function routeRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const desktopApp = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

  // Telegram y el control del piloto necesitan un proceso persistente y el
  // puente local de MT5. En la web no se pueden ejecutar: se evita que lleguen
  // siquiera al Route Handler.
  if (
    !desktopApp &&
    (pathname.startsWith("/api/telegram/") ||
      pathname === "/api/live/bot" ||
      pathname.startsWith("/api/live/bot/"))
  ) {
    return NextResponse.json(
      { ok: false, error: "Esta función solo está disponible en la app de escritorio." },
      { status: 404 },
    );
  }

  // `?lang=xx` permite servir una variante de idioma concreta para hreflang
  // sin cambiar la ruta. La cookie sigue funcionando cuando no hay query.
  const forwardedHeaders = new Headers(request.headers);
  const lang = request.nextUrl.searchParams.get("lang");
  if (isLocale(lang)) forwardedHeaders.set("x-oryon-locale", lang);
  const pass = () =>
    NextResponse.next({ request: { headers: forwardedHeaders } });

  if (pathname.startsWith("/api")) {
    // Un navegador que cambia estado desde otro sitio no pasa. Los clientes
    // sin navegador (runner, scripts) no envían Origin y siguen funcionando.
    if (isMutatingMethod(request.method) && !isTrustedOrigin(request)) {
      return NextResponse.json(
        { ok: false, error: "Origen no permitido." },
        { status: 403 },
      );
    }

    const flood = apiFloodBlocked(request);
    if (flood) {
      return NextResponse.json(
        {
          ok: false,
          error: "Demasiadas peticiones seguidas. Espera un momento.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(flood.retryAfter),
            "Cache-Control": "no-store",
          },
        },
      );
    }

    if (
      PUBLIC_API.has(pathname) ||
      PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
      hasSession ||
      RUNNER_PUBLIC.has(pathname)
    ) {
      return pass();
    }

    return NextResponse.json(
      { ok: false, error: "Inicia sesión para continuar." },
      { status: 401 },
    );
  }

  if (
    PUBLIC_FILES.has(pathname) ||
    PUBLIC_PAGES.has(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return pass();
  }

  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  return pass();
}

function withSecurityHeaders(
  request: NextRequest,
  response: NextResponse,
): NextResponse {
  const lang = request.nextUrl.searchParams.get("lang");
  if (isLocale(lang)) {
    response.cookies.set(LOCALE_COOKIE, lang, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  const dev = process.env.NODE_ENV !== "production";
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const protocol = forwardedProto || request.nextUrl.protocol.replace(":", "");
  const https = protocol === "https";

  for (const { key, value } of STATIC_SECURITY_HEADERS) {
    response.headers.set(key, value);
  }

  response.headers.set("Content-Security-Policy", buildCsp({ dev, https }));

  if (https) {
    response.headers.set("Strict-Transport-Security", HSTS_HEADER);
  }

  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    request.nextUrl.pathname !== "/api/og"
  ) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }
  if (request.nextUrl.pathname === "/api/og") {
    response.headers.set(
      "Cache-Control",
      "public, max-age=86400, s-maxage=86400, immutable",
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|yml|exe|pdf)$).*)",
  ],
};
