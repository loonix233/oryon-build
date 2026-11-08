import { NextResponse, type NextRequest } from "next/server";

/**
 * Comprobación optimista de sesión, antes de renderizar.
 *
 * Solo mira si la cookie existe: es rápida y evita renderizar la app a quien
 * no ha iniciado sesión. La validación real (sesión en base de datos y
 * propiedad de cada dato) se hace en páginas y Route Handlers.
 *
 * La entrada, el laboratorio y los cálculos (backtest, robustez y
 * optimización) son públicos: se puede probar el motor sin cuenta. Guardar
 * estrategias, usar la IA, ver el historial y operar siguen cerrados.
 */
const SESSION_COOKIE = "oryon_session";
const PUBLIC_PAGES = new Set([
  "/",
  "/lab",
  "/login",
  "/register",
  "/recuperar",
  "/verificar",
  "/contacto",
]);
const PUBLIC_PREFIXES = ["/recuperar/"];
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
const PUBLIC_API_PREFIXES = ["/api/office/"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith("/api")) {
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

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
