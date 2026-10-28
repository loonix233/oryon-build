import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";

/** Cuenta histórica de un solo usuario, anterior al registro. */
const LEGACY_USER_EMAIL = "local@oryon.local";

export type AuthOutcome =
  | { ok: true; user: SessionUser }
  | { ok: false; error: string; status: number };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Modo de un solo usuario. Si `ORYON_ALLOWED_EMAIL` está definido, solo ese
 * correo puede registrarse o iniciar sesión; el resto recibe un error genérico.
 * En local, sin la variable, el registro sigue abierto.
 */
const ALLOWED_EMAIL = (process.env.ORYON_ALLOWED_EMAIL ?? "")
  .trim()
  .toLowerCase();

export function isAllowedEmail(email: string): boolean {
  return ALLOWED_EMAIL.length === 0 || email === ALLOWED_EMAIL;
}

/**
 * Modo escritorio: la app se instala en un PC y solo debe tener una cuenta.
 * La primera cuenta se registra normalmente; a partir de ahí el registro se
 * cierra. El login no cambia: cada correo entra solo con su contraseña.
 */
const SINGLE_USER = process.env.ORYON_SINGLE_USER === "true";


export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 190) return null;
  if (!EMAIL_RE.test(email)) return null;
  return email;
}

export function passwordError(value: unknown): string | null {
  if (typeof value !== "string") return "Escribe una contraseña.";
  if (value.length < 8) return "La contraseña necesita al menos 8 caracteres.";
  if (value.length > 200) return "La contraseña es demasiado larga.";
  return null;
}

export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().slice(0, 80);
  return name.length > 0 ? name : null;
}

/**
 * La primera cuenta que se registra hereda las estrategias y despliegues del
 * modo local anterior. Solo ocurre una vez y solo si esa cuenta local no tenía
 * contraseña (es decir, nunca fue accesible desde fuera).
 */
async function claimLegacyData(userId: string): Promise<void> {
  const legacy = await prisma.user.findUnique({
    where: { email: LEGACY_USER_EMAIL },
    select: { id: true, passwordHash: true },
  });

  if (!legacy || legacy.passwordHash) return;

  await prisma.$transaction([
    prisma.strategy.updateMany({
      where: { userId: legacy.id },
      data: { userId },
    }),
    prisma.deployment.updateMany({
      where: { userId: legacy.id },
      data: { userId },
    }),
    prisma.user.deleteMany({ where: { id: legacy.id } }),
  ]);
}

export async function registerAccount(input: {
  email?: unknown;
  password?: unknown;
  name?: unknown;
}): Promise<AuthOutcome> {
  const email = normalizeEmail(input.email);
  if (!email) {
    return { ok: false, error: "Escribe un correo válido.", status: 422 };
  }

  if (!isAllowedEmail(email)) {
    return {
      ok: false,
      error: "El registro está cerrado en esta instalación.",
      status: 403,
    };
  }

  if (SINGLE_USER && (await prisma.user.count()) > 0) {
    return {
      ok: false,
      error: "El registro está cerrado en esta instalación.",
      status: 403,
    };
  }

  const invalidPassword = passwordError(input.password);
  if (invalidPassword) {
    return { ok: false, error: invalidPassword, status: 422 };
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return {
      ok: false,
      error: "Ya existe una cuenta con ese correo. Inicia sesión.",
      status: 409,
    };
  }

  const passwordHash = await hashPassword(input.password as string);
  const user = await prisma.user.create({
    data: { email, name: cleanName(input.name), passwordHash },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerifiedAt: true,
    },
  });

  await claimLegacyData(user.id);

  return { ok: true, user };
}

export async function authenticateAccount(input: {
  email?: unknown;
  password?: unknown;
}): Promise<AuthOutcome> {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";

  // Mismo mensaje para correo inexistente y contraseña errónea: no revela
  // qué correos tienen cuenta.
  const failure: AuthOutcome = {
    ok: false,
    error: "Correo o contraseña incorrectos.",
    status: 401,
  };

  if (!email || !password) return failure;

  if (!isAllowedEmail(email)) return failure;

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerifiedAt: true,
      passwordHash: true,
    },
  });

  if (!user || !user.passwordHash) return failure;

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return failure;

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerifiedAt: user.emailVerifiedAt,
    },
  };
}
