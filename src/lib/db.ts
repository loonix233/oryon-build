import { PrismaClient } from "@prisma/client";

/**
 * Cliente Prisma único por proceso.
 *
 * En desarrollo, Next.js recarga los módulos del servidor en cada cambio: sin
 * este singleton se abrirían conexiones nuevas hasta agotar el límite.
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
