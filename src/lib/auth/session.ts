import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";

/**
 * Sesiones con estado en base de datos.
 *
 * La cookie solo lleva un token aleatorio; en la tabla se guarda su SHA-256.
 * Así una copia de la base no permite suplantar a nadie y cerrar sesión es
 * inmediato (se borra la fila).
 */
export const SESSION_COOKIE = "oryon_session";
export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

/**
 * En producción la cookie solo viaja por HTTPS. La variable permite desactivarlo
 * para probar `next start` en local sin certificado; nunca en un servidor real.
 */
const COOKIE_SECURE = process.env.ORYON_COOKIE_SECURE
  ? process.env.ORYON_COOKIE_SECURE === "true"
  : process.env.NODE_ENV === "production";

/** Opciones de la cookie de sesión (las usa también el acceso directo de escritorio). */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: COOKIE_SECURE,
  path: "/",
} as const;

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  emailVerifiedAt: Date | null;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Usuario de la petición actual. `cache()` evita repetir la consulta cuando
 * varios componentes del mismo render piden la sesión.
 */
export const getSessionUser = cache(
  async (): Promise<SessionUser | null> => {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const id = hashToken(token);
    const session = await prisma.session.findUnique({
      where: { id },
      select: {
        expiresAt: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            emailVerifiedAt: true,
          },
        },
      },
    });

    if (!session) return null;

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.session.deleteMany({ where: { id } }).catch(() => undefined);
      return null;
    }

    return session.user;
  },
);

/** Para páginas: corta el render y manda a iniciar sesión. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function createSession(userId: string): Promise<void> {
  const { token, expiresAt } = await issueSession(userId);

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    ...SESSION_COOKIE_OPTIONS,
    expires: expiresAt,
  });
}

/**
 * Crea la fila de sesión y devuelve el token en claro. El Route Handler del
 * acceso directo de escritorio lo pone en la respuesta que ya está montando.
 */
export async function issueSession(
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);

  await prisma.session.deleteMany({
    where: { userId, expiresAt: { lte: new Date() } },
  });
  await prisma.session.create({
    data: { id: hashToken(token), userId, expiresAt },
  });

  return { token, expiresAt };
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session
      .deleteMany({ where: { id: hashToken(token) } })
      .catch(() => undefined);
  }

  store.delete(SESSION_COOKIE);
}

/** Cierra todas las sesiones abiertas de una cuenta (útil al cambiar contraseña). */
export async function destroyUserSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
