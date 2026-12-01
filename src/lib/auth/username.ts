import { prisma } from "@/lib/db";

/**
 * Nombre de usuario visible (el que aparece en la biblioteca y en el perfil
 * público). Es único por cuenta para que nadie pueda hacerse pasar por otro.
 */
export const USERNAME_MAX = 80;

/** Normaliza el nombre: sin extremos, sin espacios dobles y sin pasar del máximo. */
export function normalizeUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, USERNAME_MAX);
  return name.length > 0 ? name : null;
}

/**
 * ¿Está cogido ese nombre? Compara sin distinguir mayúsculas y permite excluir
 * al propio usuario para que pueda guardar su perfil sin cambiarlo.
 */
export async function usernameTaken(
  name: string,
  exceptUserId?: string,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "User"
    WHERE "name" IS NOT NULL
      AND "passwordHash" <> ''
      AND lower("name") = lower(${name})
      AND "id" <> ${exceptUserId ?? ""}
    LIMIT 1
  `;
  return rows.length > 0;
}

export const USERNAME_TAKEN_ERROR =
  "Ese nombre de usuario ya está en uso. Elige otro.";
