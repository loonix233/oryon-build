import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { passwordError } from "@/lib/auth/password-policy";
import {
  normalizeUsername,
  USERNAME_TAKEN_ERROR,
  usernameTaken,
} from "@/lib/auth/username";
import type { SessionUser } from "@/lib/auth/session";
import { breachedPasswordError } from "@/lib/security/breached-password";

/** Cuenta histórica de un solo usuario, anterior al registro. */
const LEGACY_USER_EMAIL = "local@oryon.local";

export type AuthOutcome =
  | { ok: true; user: SessionUser }
  | { ok: false; error: string; status: number };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Hash de relleno con los mismos parámetros que los reales.
 *
 * Cuando el correo no existe no hay hash contra el que comparar, y responder
 * al instante delataría qué cuentas están registradas. Verificar contra este
 * hash cuesta lo mismo que una comprobación real.
 */
const TIMING_DUMMY_HASH =
  "scrypt$16384$8$1$7161254468f68d9692be5f6a09ae2d9d$0509cfa9e60f8118da3b5dc7e1604d2b97e1a657f089db91d1c4791b88ee4bf69985c2c52227d98e69eeca0c4114d1363c311df8d52dca1bbfeb77d724e4927f";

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
  /** El usuario marca la casilla de contraseña débil. */
  acceptWeakPassword?: unknown;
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

  const invalidPassword = passwordError(input.password, {
    acceptWeak: input.acceptWeakPassword === true,
  });
  if (invalidPassword) {
    return { ok: false, error: invalidPassword, status: 422 };
  }

  const breached = await breachedPasswordError(input.password as string);
  if (breached) {
    return { ok: false, error: breached, status: 422 };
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

  const name = normalizeUsername(input.name);
  if (name && (await usernameTaken(name))) {
    return { ok: false, error: USERNAME_TAKEN_ERROR, status: 409 };
  }

  const passwordHash = await hashPassword(input.password as string);
  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      // En escritorio la cuenta es local y no hay buzón real al que verificar:
      // se da por verificada para no bloquear las funciones que lo exigen.
      emailVerifiedAt: SINGLE_USER ? new Date() : null,
    },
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

  if (!user || !user.passwordHash) {
    // Se gasta el mismo tiempo que una verificación real antes de fallar.
    await verifyPassword(password, TIMING_DUMMY_HASH);
    return failure;
  }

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
