import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

/**
 * Tokens de correo con caducidad y un solo uso.
 *
 * El enlace lleva el token en claro; en la tabla solo queda su SHA-256, igual
 * que las sesiones. Al usarlo se marca `usedAt`, así que reenviar el mismo
 * enlace no vuelve a servir.
 */
export type EmailTokenType = "verify" | "reset";

export const EMAIL_TOKEN_TTL_MS: Record<EmailTokenType, number> = {
  verify: 24 * 60 * 60 * 1000,
  reset: 60 * 60 * 1000,
};

export function hashEmailToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Genera el token, guarda su hash y devuelve el token en claro para el enlace. */
export async function createEmailToken(
  userId: string,
  type: EmailTokenType,
  now = Date.now(),
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + EMAIL_TOKEN_TTL_MS[type]);

  // Un token nuevo invalida los anteriores del mismo tipo.
  await prisma.emailToken.deleteMany({ where: { userId, type } });
  await prisma.emailToken.create({
    data: { id: hashEmailToken(token), userId, type, expiresAt },
  });

  return token;
}

/**
 * Devuelve el usuario dueño del token si sigue siendo válido, o null. No lo
 * consume: quien llama decide cuándo marcarlo usado.
 */
export async function findEmailToken(
  token: string,
  type: EmailTokenType,
  now = new Date(),
): Promise<{ id: string; userId: string } | null> {
  if (!token) return null;

  const stored = await prisma.emailToken.findUnique({
    where: { id: hashEmailToken(token) },
    select: { id: true, userId: true, type: true, expiresAt: true, usedAt: true },
  });

  if (!stored) return null;
  if (stored.type !== type) return null;
  if (stored.usedAt) return null;
  if (stored.expiresAt.getTime() <= now.getTime()) return null;

  return { id: stored.id, userId: stored.userId };
}

/** Marca el token como usado; devuelve false si otro proceso se adelantó. */
export async function consumeEmailToken(id: string): Promise<boolean> {
  const result = await prisma.emailToken.updateMany({
    where: { id, usedAt: null },
    data: { usedAt: new Date() },
  });

  return result.count === 1;
}

/** Limpieza oportunista de tokens caducados o ya usados. */
export async function pruneEmailTokens(now = new Date()): Promise<void> {
  await prisma.emailToken
    .deleteMany({
      where: {
        OR: [{ expiresAt: { lte: now } }, { usedAt: { not: null } }],
      },
    })
    .catch(() => undefined);
}
