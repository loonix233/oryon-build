import { type SessionUser } from "@/lib/auth/session";

/**
 * Autorización para Route Handlers. A diferencia de `requireUser()` no
 * redirige: devuelve null para que la ruta responda 401 en JSON.
 * En desarrollo permite acceso sin auth para facilitar testing local.
 */
export async function getApiUser(): Promise<SessionUser | null> {
  const { getSessionUser } = await import("@/lib/auth/session");
  const user = await getSessionUser();
  if (user) return user;

  // En desarrollo, las rutas de API siguen funcionando sin sesión para
  // facilitar las pruebas locales. Si hay sesión, manda siempre el usuario real.
  if (process.env.NODE_ENV === "development") {
    return {
      id: "dev",
      email: "dev@local",
      name: "Dev User",
      emailVerifiedAt: null,
    };
  }

  return null;
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { ok: false, error: "Inicia sesión para continuar." },
    { status: 401 },
  );
}
