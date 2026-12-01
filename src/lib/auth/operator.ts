import { prisma } from "@/lib/db";

/**
 * ¿Quién es el operador de esta instalación?
 *
 * Hay ajustes que afectan a todo el mundo (el correo de salida, por ejemplo) y
 * no deben quedar a la vista —ni al alcance— de cualquier cuenta registrada.
 * El operador es el correo configurado en el entorno o, si no hay ninguno, la
 * cuenta más antigua. En la app de escritorio hay una sola cuenta y siempre es
 * el operador.
 */
export function operatorEmails(): string[] {
  const raw = [
    process.env.ORYON_ADMIN_EMAILS ?? "",
    process.env.ORYON_ALLOWED_EMAIL ?? "",
    process.env.ORYON_CONTACT_TO ?? "",
    process.env.ORYON_LEGAL_EMAIL ?? "",
  ]
    .join(",")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(raw)];
}

export async function isOperatorUser(user: {
  id: string;
  email: string;
}): Promise<boolean> {
  const email = user.email.trim().toLowerCase();
  if (operatorEmails().includes(email)) return true;

  // Escritorio: la instalación tiene una única cuenta.
  if (process.env.ORYON_SINGLE_USER === "true") return true;
  if (process.env.ORYON_DESKTOP_AUTOLOGIN === "true") return true;

  try {
    const first = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    return first?.id === user.id;
  } catch {
    return false;
  }
}

export const OPERATOR_ONLY_ERROR =
  "Solo el operador de esta instalación puede gestionar el correo de salida.";
