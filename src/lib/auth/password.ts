import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

/**
 * Hash de contraseña con scrypt, incluido en Node. No hace falta bcrypt ni
 * argon2: scrypt es resistente a fuerza bruta y no añade dependencias.
 *
 * Formato guardado: scrypt$N$r$p$saltHex$hashHex
 */
const KEY_LENGTH = 64;
const PARAMS: Required<Pick<ScryptOptions, "N" | "r" | "p" | "maxmem">> = {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

function derive(
  password: string,
  salt: Buffer,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS);
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("hex"),
    key.toString("hex"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4], "hex");
  const expected = Buffer.from(parts[5], "hex");

  if (
    !Number.isInteger(N) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    salt.length === 0 ||
    expected.length !== KEY_LENGTH
  ) {
    return false;
  }

  try {
    const key = await derive(password, salt, { N, r, p, maxmem: PARAMS.maxmem });
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}
