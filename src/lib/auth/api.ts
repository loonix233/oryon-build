import { getSessionUser, type SessionUser } from "@/lib/auth/session";

/**
 * Autorización para Route Handlers. A diferencia de `requireUser()` no
 * redirige: devuelve null para que la ruta responda 401 en JSON.
 */
export async function getApiUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { ok: false, error: "Inicia sesión para continuar." },
    { status: 401 },
  );
}
