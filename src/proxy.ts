import { NextResponse, type NextRequest } from "next/server";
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
const PUBLIC_PREFIXES = ["/recuperar/", "/s/", "/biblioteca/", "/u/"];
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
  "/api/runner/pair/redeem",
]);
const PUBLIC_API = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/desktop",
  "/api/auth/logout",
  "/api/auth/verify-email",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/backtest",
  "/api/demo",
  "/api/status",
  "/api/waitlist",
  "/api/billing/webhook",
  "/api/walkforward",
  "/api/optimize",
  "/api/optimize/walkforward",
  "/api/optimize/sensitivity",
  "/api/contact",
]);
/**
 * La oficina virtual es una app aparte (Vite, otro puerto). Sus rutas se
 * autorizan dentro del Route Handler: lecturas públicas y IA con sesión o
 * `ORYON_OFFICE_TOKEN`. Así el proxy no la corta antes de tiempo.
 */
const PUBLIC_API_PREFIXES = ["/api/office/", "/api/shares/"];

export function proxy(request: NextRequest) {
  return withSecurityHeaders(request, routeRequest(request));
}

function routeRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith("/api")) {
    // Un navegador que cambia estado desde otro sitio no pasa. Los clientes
    // sin navegador (runner, scripts) no envían Origin y siguen funcionando.
    if (isMutatingMethod(request.method) && !isTrustedOrigin(request)) {
      return NextResponse.json(
        { ok: false, error: "Origen no permitido." },
        { status: 403 },
      );
    }

    if (
      PUBLIC_API.has(pathname) ||
      PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
      hasSession ||
      RUNNER_PUBLIC.has(pathname)
    ) {
      return NextResponse.next();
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
    return NextResponse.next();
  }

  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

function withSecurityHeaders(
  request: NextRequest,
  response: NextResponse,
): NextResponse {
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

  if (request.nextUrl.pathname.startsWith("/api/")) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
