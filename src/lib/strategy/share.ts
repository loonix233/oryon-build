import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

/**
 * Enlaces de solo lectura.
 *
 * El token viaja en la URL; en la base solo se guarda su SHA-256. Así una copia
 * de la base no permite abrir los enlaces. Cada versión tiene como máximo un
 * enlace activo: volver a compartir rota el token anterior.
 */
export const SHARE_TOKEN_BYTES = 32;

export function newShareToken(): string {
  return randomBytes(SHARE_TOKEN_BYTES).toString("base64url");
}

export function hashShareToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function looksLikeShareToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

export async function findSharedVersion(token: string) {
  if (!looksLikeShareToken(token)) return null;

  return prisma.strategyShare.findUnique({
    where: { tokenHash: hashShareToken(token) },
    include: {
      version: {
        select: {
          id: true,
          version: true,
          definition: true,
          createdAt: true,
          strategy: {
            select: { id: true, name: true, description: true },
          },
          runs: {
            orderBy: { startedAt: "desc" },
            take: 1,
            select: {
              startedAt: true,
              dataSource: true,
              provider: true,
              symbol: true,
              timeframe: true,
              bars: true,
              metrics: true,
            },
          },
        },
      },
    },
  });
}

export type SharedVersion = NonNullable<
  Awaited<ReturnType<typeof findSharedVersion>>
>;
