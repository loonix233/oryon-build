import { createHash, randomBytes } from "node:crypto";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import { verifyPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";
import {
  consumeRecoveryCode,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  twoFactorUri,
  verifyTotpCode,
} from "@/lib/auth/totp";
import { prisma } from "@/lib/db";

/**
 * Segundo factor en base de datos.
 *
 * El secreto TOTP se guarda cifrado con la misma clave local que las claves de
 * IA. Los códigos de recuperación solo se guardan como SHA-256 y se muestran
 * una única vez. Entre la contraseña y el código hay un reto temporal de cinco
 * minutos; así el login no crea sesión hasta completar el segundo paso.
 */
export const CHALLENGE_TTL_MS = 5 * 60_000;
export const MAX_CHALLENGE_ATTEMPTS = 5;

function hashChallengeToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: Date | null;
  recoveryCodesRemaining: number;
}

export async function getTwoFactorStatus(
  userId: string,
): Promise<TwoFactorStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { twoFactorEnabledAt: true, twoFactorRecoveryCodes: true },
  });

  return {
    enabled: Boolean(user?.twoFactorEnabledAt),
    enabledAt: user?.twoFactorEnabledAt ?? null,
    recoveryCodesRemaining: user
      ? user.twoFactorRecoveryCodes.split(",").filter(Boolean).length
      : 0,
  };
}

export async function verifyAccountPassword(
  userId: string,
  password: string,
): Promise<boolean> {
  if (!password) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user?.passwordHash) return false;
  return verifyPassword(password, user.passwordHash);
}

export type SetupResult =
  | {
      ok: true;
      secret: string;
      uri: string;
    }
  | { ok: false; error: string; status: number };

/** Genera un secreto pendiente. Aún no activa el segundo factor. */
export async function startTwoFactorSetup(
  userId: string,
  password: string,
): Promise<SetupResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      passwordHash: true,
      twoFactorEnabledAt: true,
    },
  });

  if (!user?.passwordHash) {
    return {
      ok: false,
      error: "Esta cuenta no admite el segundo factor.",
      status: 400,
    };
  }

  if (user.twoFactorEnabledAt) {
    return {
      ok: false,
      error: "El segundo factor ya está activado. Desactívalo antes de cambiarlo.",
      status: 409,
    };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    return {
      ok: false,
      error: "La contraseña no es correcta.",
      status: 401,
    };
  }

  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorSecret: encryptSecret(secret),
      twoFactorEnabledAt: null,
      twoFactorRecoveryCodes: "",
    },
  });

  return {
    ok: true,
    secret,
    uri: twoFactorUri(secret, user.email),
  };
}

export type EnableResult =
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; error: string; status: number };

export async function enableTwoFactor(
  userId: string,
  code: string,
): Promise<EnableResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { twoFactorSecret: true, twoFactorEnabledAt: true },
  });

  if (!user) {
    return { ok: false, error: "La cuenta no existe.", status: 404 };
  }
  if (user.twoFactorEnabledAt) {
    return {
      ok: false,
      error: "El segundo factor ya está activado.",
      status: 409,
    };
  }

  const secret = decryptSecret(user.twoFactorSecret);
  if (!secret) {
    return {
      ok: false,
      error: "Primero genera el código QR o la clave manual.",
      status: 400,
    };
  }

  if (!verifyTotpCode(secret, code)) {
    return {
      ok: false,
      error: "El código no es válido o ha caducado.",
      status: 401,
    };
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabledAt: new Date(),
      twoFactorRecoveryCodes: recoveryCodes.map(hashRecoveryCode).join(","),
    },
  });

  return { ok: true, recoveryCodes };
}

export type DisableResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

/** Para desactivar hace falta la contraseña y un código vigente. */
export async function disableTwoFactor(
  userId: string,
  input: { password: string; code: string },
): Promise<DisableResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      passwordHash: true,
      twoFactorSecret: true,
      twoFactorRecoveryCodes: true,
      twoFactorEnabledAt: true,
    },
  });

  if (!user?.twoFactorEnabledAt) {
    return {
      ok: false,
      error: "El segundo factor no está activado.",
      status: 409,
    };
  }

  if (!user.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
    return {
      ok: false,
      error: "La contraseña no es correcta.",
      status: 401,
    };
  }

  const secret = decryptSecret(user.twoFactorSecret);
  const totpValid = verifyTotpCode(secret, input.code);
  const recoveryRemaining = totpValid
    ? null
    : consumeRecoveryCode(user.twoFactorRecoveryCodes, input.code);

  if (!totpValid && !recoveryRemaining) {
    return {
      ok: false,
      error: "El código no es válido o ha caducado.",
      status: 401,
    };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorSecret: "",
      twoFactorEnabledAt: null,
      twoFactorRecoveryCodes: "",
    },
  });
  await prisma.twoFactorChallenge.deleteMany({ where: { userId } });

  return { ok: true };
}

export type RecoveryCodesResult =
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; error: string; status: number };

/** Sustituye los códigos de recuperación por diez nuevos. */
export async function regenerateRecoveryCodes(
  userId: string,
  input: { password: string; code: string },
): Promise<RecoveryCodesResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      passwordHash: true,
      twoFactorSecret: true,
      twoFactorRecoveryCodes: true,
      twoFactorEnabledAt: true,
    },
  });

  if (!user?.twoFactorEnabledAt) {
    return {
      ok: false,
      error: "El segundo factor no está activado.",
      status: 409,
    };
  }

  if (!user.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
    return {
      ok: false,
      error: "La contraseña no es correcta.",
      status: 401,
    };
  }

  // Se acepta el código TOTP o uno de recuperación: así quien ha perdido el
  // teléfono puede volver a tener diez códigos nuevos.
  const totpValid = verifyTotpCode(
    decryptSecret(user.twoFactorSecret),
    input.code,
  );
  const recoveryValid =
    !totpValid &&
    consumeRecoveryCode(user.twoFactorRecoveryCodes, input.code) !== null;

  if (!totpValid && !recoveryValid) {
    return {
      ok: false,
      error: "El código no es válido o ha caducado.",
      status: 401,
    };
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorRecoveryCodes: recoveryCodes.map(hashRecoveryCode).join(","),
    },
  });

  return { ok: true, recoveryCodes };
}

/** Crea un reto de un solo uso y devuelve el token en claro. */
export async function createTwoFactorChallenge(
  userId: string,
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();

  await prisma.twoFactorChallenge.deleteMany({
    where: {
      userId,
      OR: [{ expiresAt: { lte: now } }, { usedAt: { not: null } }],
    },
  });

  await prisma.twoFactorChallenge.create({
    data: {
      id: hashChallengeToken(token),
      userId,
      expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
    },
  });

  return token;
}

export type VerifyChallengeResult =
  | {
      ok: true;
      user: SessionUser;
      usedRecoveryCode: boolean;
      recoveryCodesRemaining: number;
    }
  | { ok: false; error: string; expired: boolean };

/**
 * Comprueba el reto y el código. El reto se marca como usado de forma atómica:
 * dos peticiones simultáneas no pueden abrir dos sesiones con el mismo reto.
 */
export async function verifyTwoFactorChallenge(
  token: string,
  code: string,
): Promise<VerifyChallengeResult> {
  if (!token) {
    return {
      ok: false,
      error: "El acceso ha caducado. Vuelve a iniciar sesión.",
      expired: true,
    };
  }

  const id = hashChallengeToken(token);
  const challenge = await prisma.twoFactorChallenge.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          emailVerifiedAt: true,
          twoFactorSecret: true,
          twoFactorRecoveryCodes: true,
          twoFactorEnabledAt: true,
        },
      },
    },
  });

  if (
    !challenge ||
    challenge.usedAt ||
    challenge.expiresAt.getTime() <= Date.now() ||
    challenge.attempts >= MAX_CHALLENGE_ATTEMPTS ||
    !challenge.user.twoFactorEnabledAt
  ) {
    return {
      ok: false,
      error: "El acceso ha caducado. Vuelve a iniciar sesión.",
      expired: true,
    };
  }

  const secret = decryptSecret(challenge.user.twoFactorSecret);
  const totpValid = verifyTotpCode(secret, code);
  const remaining = totpValid
    ? null
    : consumeRecoveryCode(challenge.user.twoFactorRecoveryCodes, code);

  if (!totpValid && !remaining) {
    const updated = await prisma.twoFactorChallenge.update({
      where: { id },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    if (updated.attempts >= MAX_CHALLENGE_ATTEMPTS) {
      await prisma.twoFactorChallenge.deleteMany({ where: { id } });
      return {
        ok: false,
        error:
          "Demasiados códigos incorrectos. Vuelve a iniciar sesión.",
        expired: true,
      };
    }
    return {
      ok: false,
      error: "El código no es válido o ha caducado.",
      expired: false,
    };
  }

  const now = new Date();
  const claimed = await prisma.twoFactorChallenge.updateMany({
    where: { id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });

  if (claimed.count === 0) {
    return {
      ok: false,
      error: "El acceso ha caducado. Vuelve a iniciar sesión.",
      expired: true,
    };
  }

  if (remaining) {
    await prisma.user.update({
      where: { id: challenge.user.id },
      data: { twoFactorRecoveryCodes: remaining.join(",") },
    });
  }

  const recoveryCodesRemaining = remaining
    ? remaining.length
    : challenge.user.twoFactorRecoveryCodes.split(",").filter(Boolean).length;

  return {
    ok: true,
    usedRecoveryCode: Boolean(remaining),
    recoveryCodesRemaining,
    user: {
      id: challenge.user.id,
      email: challenge.user.email,
      name: challenge.user.name,
      emailVerifiedAt: challenge.user.emailVerifiedAt,
    },
  };
}
