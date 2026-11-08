import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/next-path";
import { issueSession, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { limitIpAction } from "@/lib/rate-limit";

/**
 * Acceso directo de la app de escritorio.
 *
 * La app corre en el propio PC con un único usuario y no tiene sentido pedir
 * una contraseña cada vez que se abre. Esta ruta crea la sesión de la única
 * cuenta existente y entra.
 *
 * Solo funciona si `ORYON_DESKTOP_AUTOLOGIN=true` (lo pone el proceso de
 * Electron, nunca la web) y si la petición llega a 127.0.0.1. En Vercel esta
 * variable no existe, así que la ruta se comporta como un simple «ve al login».
 */
export async function GET(request: Request) {
  const limited = await limitIpAction(
    request,
    "desktop-auth",
    30,
    15 * 60_000,
    "Demasiados accesos seguidos. Espera un momento.",
  );
  if (limited) return limited;

  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"), "/");

  if (
    process.env.ORYON_DESKTOP_AUTOLOGIN !== "true" ||
    !isLoopback(request) ||
    !validDesktopToken(url.searchParams.get("token") ?? "")
  ) {
    return redirectTo(`/login?next=${encodeURIComponent(next)}`);
  }

  const user = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  // Primera ejecución: todavía no hay cuenta; se abre el registro.
  if (!user) {
    return redirectTo("/register");
  }

  const { token, expiresAt } = await issueSession(user.id);
  const response = redirectTo(next);
  response.cookies.set(SESSION_COOKIE, token, {
    ...SESSION_COOKIE_OPTIONS,
    expires: expiresAt,
  });

  return response;
}

/**
 * Redirección relativa: así el destino conserva el host real (127.0.0.1) y la
 * cookie de sesión vale para ese mismo origen.
 */
function redirectTo(path: string): NextResponse {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}

function isLoopback(request: Request): boolean {
  const host = request.headers.get("host") ?? "";
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
}

/**
 * Token efímero que Electron genera en cada arranque y pasa por la URL.
 * Sin este token, cualquier proceso local podría pedir esta ruta y entrar.
 */
function validDesktopToken(provided: string): boolean {
  const expected = process.env.ORYON_DESKTOP_AUTOLOGIN_TOKEN?.trim() ?? "";
  if (expected.length < 32 || provided.length !== expected.length) return false;

  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}
