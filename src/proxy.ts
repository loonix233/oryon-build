import { NextResponse, type NextRequest } from "next/server";

/**
 * Comprobación optimista de sesión, antes de renderizar.
 *
 * Solo mira si la cookie existe: es rápida y evita renderizar la app a quien
 * no ha iniciado sesión. La validación real (sesión en base de datos y
 * propiedad de cada dato) se hace en páginas y Route Handlers.
 */
const SESSION_COOKIE = "oryon_session";
const PUBLIC_PAGES = new Set(["/login", "/register"]);
const AUTH_API = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith("/api")) {
    if (AUTH_API.has(pathname) || hasSession) return NextResponse.next();

    return NextResponse.json(
      { ok: false, error: "Inicia sesión para continuar." },
      { status: 401 },
    );
  }

  if (PUBLIC_PAGES.has(pathname)) {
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
