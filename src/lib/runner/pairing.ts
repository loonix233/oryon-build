import { createHash, randomBytes, randomInt } from "node:crypto";

/**
 * Emparejamiento entre la web y el PC.
 *
 * La web no puede hablar con MetaTrader 5: el PC es quien ejecuta. Para que la
 * web sepa que las peticiones vienen de *tu* PC, este pide un código corto en
 * la web, lo introduce en la app de escritorio y recibe un token de larga
 * duración. En la base solo se guardan hashes, igual que con las sesiones.
 */

/** Cuánto vive un código de emparejamiento. */
export const PAIRING_TTL_MS = 10 * 60_000;

/** Alfabeto sin letras ni números que se confunden al copiarlos a mano. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Quita guiones y espacios: `abcd-1234` y `ABCD 1234` son el mismo código. */
export function normalizePairingCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Código de 8 caracteres, mostrado como `ABCD-EFGH`. */
export function newPairingCode(): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Token de larga duración que el PC guarda en su carpeta de datos. */
export function newRunnerToken(): string {
  return randomBytes(32).toString("hex");
}

/** Comprueba el formato de un código antes de tocar la base. */
export function isPairingCode(value: string): boolean {
  const code = normalizePairingCode(value);
  return code.length === CODE_LENGTH && /^[A-Z0-9]+$/.test(code);
}
