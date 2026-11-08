import { type SessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

/**
 * Autorización para Route Handlers. A diferencia de `requireUser()` no
 * redirige: devuelve null para que la ruta responda 401 en JSON.
 *
 * El antiguo bypass de desarrollo entraba como un usuario falso "dev" en
 * cualquier proceso con NODE_ENV=development. Ahora es opt-in explícito
 * (`ORYON_DEV_BYPASS=1`), solo en desarrollo y solo si existe una cuenta real;
 * sin la variable, la API exige sesión como en producción.
 */
export async function getApiUser(): Promise<SessionUser | null> {
  const { getSessionUser } = await import("@/lib/auth/session");
  const user = await getSessionUser();
  if (user) return user;

  if (
    process.env.NODE_ENV === "development" &&
    process.env.ORYON_DEV_BYPASS === "1"
  ) {
    const fallback = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerifiedAt: true,
      },
    });
    if (fallback) return fallback;
  }

  return null;
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { ok: false, error: "Inicia sesión para continuar." },
    { status: 401 },
  );
}
