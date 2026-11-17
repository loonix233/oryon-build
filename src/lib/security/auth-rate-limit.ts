/**
 * Reglas de autenticación: intentos por IP y por correo, con bloqueo
 * progresivo cuando alguien insiste.
 *
 * El correo se guarda hasheado en las claves para no dejar PII en Redis.
 * Un login correcto limpia los contadores del correo (pero no los de la IP,
 * que puede ser compartida por varios usuarios).
 */
import { createHash } from "node:crypto";
import {
  blockedFor,
  clearKey,
  clientKey,
  emailKey,
  incrementViolation,
  setBlock,
  takeWindow,
} from "@/lib/rate-limit";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 1.º bloqueo 15 min, luego 1 h, 6 h y 24 h. */
const BLOCK_STEPS = [15 * MINUTE, HOUR, 6 * HOUR, DAY];

const LOGIN_ATTEMPTS = {
  ip: { limit: 30, windowMs: 15 * MINUTE },
  email: { limit: 10, windowMs: 15 * MINUTE },
};

const LOGIN_FAILURES = {
  ip: { limit: 20, windowMs: 15 * MINUTE },
  email: { limit: 5, windowMs: 15 * MINUTE },
};

const REGISTER_ATTEMPTS = {
  ip: { limit: 5, windowMs: HOUR },
  email: { limit: 3, windowMs: DAY },
};

const EMAIL_ACTIONS = {
  forgot: {
    ip: { limit: 5, windowMs: 15 * MINUTE },
    email: { limit: 3, windowMs: HOUR },
  },
  resend: {
    ip: { limit: 5, windowMs: 15 * MINUTE },
    email: { limit: 3, windowMs: HOUR },
  },
} as const;

export type EmailAction = keyof typeof EMAIL_ACTIONS;

export interface AuthRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function loginKeys(request: Request, email: string) {
  const ip = clientKey(request);
  const mail = emailKey(email || "invalid");
  return {
    ip: `login:ip:${ip}`,
    email: `login:email:${mail}`,
    failIp: `login:fail:ip:${ip}`,
    failEmail: `login:fail:email:${mail}`,
  };
}

async function maxBlock(keys: string[]): Promise<number> {
  const values = await Promise.all(keys.map((key) => blockedFor(key)));
  return Math.max(0, ...values);
}

async function escalate(key: string): Promise<void> {
  const count = await incrementViolation(key, DAY);
  const index = Math.min(Math.max(count - 1, 0), BLOCK_STEPS.length - 1);
  await setBlock(key, BLOCK_STEPS[index]);
}

/** Se llama antes de comprobar la contraseña. */
export async function checkLoginAttempt(
  request: Request,
  email: string,
): Promise<AuthRateLimitResult> {
  const keys = loginKeys(request, email);

  const blocked = await maxBlock([keys.ip, keys.email]);
  if (blocked > 0) {
    return { allowed: false, retryAfterSeconds: blocked };
  }

  const [ip, mail] = await Promise.all([
    takeWindow(keys.ip, LOGIN_ATTEMPTS.ip),
    takeWindow(keys.email, LOGIN_ATTEMPTS.email),
  ]);

  if (!ip.allowed || !mail.allowed) {
    const retryAfterSeconds = Math.max(
      ip.retryAfterSeconds,
      mail.retryAfterSeconds,
    );
    await Promise.all([escalate(keys.ip), escalate(keys.email)]);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Se llama solo cuando la contraseña es incorrecta. */
export async function recordLoginFailure(
  request: Request,
  email: string,
): Promise<void> {
  const keys = loginKeys(request, email);

  const [ip, mail] = await Promise.all([
    takeWindow(keys.failIp, LOGIN_FAILURES.ip),
    takeWindow(keys.failEmail, LOGIN_FAILURES.email),
  ]);

  if (!mail.allowed || mail.remaining === 0) await escalate(keys.email);
  if (!ip.allowed || ip.remaining === 0) await escalate(keys.ip);
}

/** Un login correcto limpia el castigo del correo. */
export async function recordLoginSuccess(
  request: Request,
  email: string,
): Promise<void> {
  const keys = loginKeys(request, email);
  await clearKey(keys.email, keys.failEmail);
}

/** Se llama antes de crear la cuenta. */
export async function checkRegisterAttempt(
  request: Request,
  email: string,
): Promise<AuthRateLimitResult> {
  const ipKey = `register:ip:${clientKey(request)}`;
  const mailKey = `register:email:${emailKey(email || "invalid")}`;

  const blocked = await maxBlock([ipKey, mailKey]);
  if (blocked > 0) {
    return { allowed: false, retryAfterSeconds: blocked };
  }

  const [ip, mail] = await Promise.all([
    takeWindow(ipKey, REGISTER_ATTEMPTS.ip),
    takeWindow(mailKey, REGISTER_ATTEMPTS.email),
  ]);

  if (!ip.allowed || !mail.allowed) {
    const retryAfterSeconds = Math.max(
      ip.retryAfterSeconds,
      mail.retryAfterSeconds,
    );
    await Promise.all([escalate(ipKey), escalate(mailKey)]);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Recuperación de contraseña y reenvío de verificación. */
export async function checkEmailActionAttempt(
  request: Request,
  email: string,
  action: EmailAction,
): Promise<AuthRateLimitResult> {
  const limits = EMAIL_ACTIONS[action];
  const ipKey = `${action}:ip:${clientKey(request)}`;
  const mailKey = `${action}:email:${emailKey(email || "invalid")}`;

  const blocked = await maxBlock([ipKey, mailKey]);
  if (blocked > 0) {
    return { allowed: false, retryAfterSeconds: blocked };
  }

  const [ip, mail] = await Promise.all([
    takeWindow(ipKey, limits.ip),
    takeWindow(mailKey, limits.email),
  ]);

  if (!ip.allowed || !mail.allowed) {
    const retryAfterSeconds = Math.max(
      ip.retryAfterSeconds,
      mail.retryAfterSeconds,
    );
    await Promise.all([escalate(ipKey), escalate(mailKey)]);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Intentos contra enlaces de un solo uso (reset, verificación). */
export async function checkTokenActionAttempt(
  request: Request,
  kind: "reset" | "verify",
): Promise<AuthRateLimitResult> {
  const result = await takeWindow(`${kind}:token:ip:${clientKey(request)}`, {
    limit: 30,
    windowMs: 15 * MINUTE,
  });
  return {
    allowed: result.allowed,
    retryAfterSeconds: result.retryAfterSeconds,
  };
}

/**
 * Segundo paso del login. El reto se identifica por su hash: la clave de
 * Redis nunca contiene el token que permite abrir la sesión.
 */
export async function checkTwoFactorAttempt(
  request: Request,
  challengeToken: string,
): Promise<AuthRateLimitResult> {
  const ipKey = `2fa:ip:${clientKey(request)}`;
  const challengeKey = `2fa:challenge:${createHash("sha256")
    .update(challengeToken || "invalid")
    .digest("hex")
    .slice(0, 32)}`;

  const blocked = await maxBlock([ipKey, challengeKey]);
  if (blocked > 0) {
    return { allowed: false, retryAfterSeconds: blocked };
  }

  const [ip, challenge] = await Promise.all([
    takeWindow(ipKey, { limit: 30, windowMs: 15 * MINUTE }),
    takeWindow(challengeKey, { limit: 10, windowMs: 10 * MINUTE }),
  ]);

  if (!ip.allowed || !challenge.allowed) {
    const retryAfterSeconds = Math.max(
      ip.retryAfterSeconds,
      challenge.retryAfterSeconds,
    );
    await Promise.all([escalate(ipKey), escalate(challengeKey)]);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Un código 2FA incorrecto cuenta para el bloqueo por IP. */
export async function recordTwoFactorFailure(
  request: Request,
  challengeToken: string,
): Promise<void> {
  const ipKey = `2fa:fail:ip:${clientKey(request)}`;
  const result = await takeWindow(ipKey, {
    limit: 10,
    windowMs: 15 * MINUTE,
  });
  if (!result.allowed || result.remaining === 0) {
    await escalate(`2fa:ip:${clientKey(request)}`);
    await escalate(
      `2fa:challenge:${createHash("sha256")
        .update(challengeToken || "invalid")
        .digest("hex")
        .slice(0, 32)}`,
    );
  }
}

/** Acción autenticada limitada por usuario (cambio de contraseña, etc.). */
export async function checkUserActionAttempt(
  userId: string,
  group: string,
  limit: number,
  windowMs: number,
): Promise<AuthRateLimitResult> {
  const result = await takeWindow(`${group}:user:${userId}`, {
    limit,
    windowMs,
  });
  return {
    allowed: result.allowed,
    retryAfterSeconds: result.retryAfterSeconds,
  };
}
