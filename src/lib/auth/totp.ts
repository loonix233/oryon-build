import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * TOTP (RFC 6238) y códigos de recuperación.
 *
 * Sin dependencias externas: HMAC-SHA1 sobre Node. El secreto se guarda en
 * base32 porque es lo que esperan Google Authenticator, Authy, 1Password,
 * Bitwarden y similares al introducirlo a mano o al leer el `otpauth://`.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_SECRET_BYTES = 20;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_LENGTH = 8;

export const TOTP_PERIOD_SECONDS = TOTP_STEP_SECONDS;
export const RECOVERY_CODE_COUNT = 10;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(value: string): Buffer | null {
  const clean = value
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/=+$/g, "");

  if (clean.length === 0) return null;

  let bits = 0;
  let current = 0;
  const bytes: number[] = [];

  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) return null;

    current = (current << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((current >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(TOTP_SECRET_BYTES));
}

function hotp(secret: Buffer, counter: number): string {
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 0x1_0000_0000), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);

  const digest = createHmac("sha1", secret).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

function counterAt(atMs: number): number {
  return Math.floor(atMs / 1000 / TOTP_STEP_SECONDS);
}

export function generateTotpCode(
  secret: string,
  atMs: number = Date.now(),
): string | null {
  const key = base32Decode(secret);
  if (!key || key.length < 10) return null;
  return hotp(key, counterAt(atMs));
}

function safeEqualText(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Acepta el código actual y el anterior/siguiente paso para tolerar relojes
 * desincronizados hasta 30 segundos.
 */
export function verifyTotpCode(
  secret: string,
  code: unknown,
  atMs: number = Date.now(),
  window = 1,
): boolean {
  if (typeof code !== "string") return false;
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return false;

  const key = base32Decode(secret);
  if (!key || key.length < 10) return false;

  const counter = counterAt(atMs);
  for (let offset = -window; offset <= window; offset += 1) {
    if (safeEqualText(hotp(key, counter + offset), clean)) return true;
  }
  return false;
}

/** Enlace que abren las apps autenticadoras al pulsarlo o al pegarlo. */
export function twoFactorUri(
  secret: string,
  email: string,
  issuer = "Oryon",
): string {
  const label = `${issuer}:${email}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${encodeURIComponent(label)}?${params.toString()}`;
}

export function normalizeRecoveryCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(value: string): string {
  return createHash("sha256")
    .update(normalizeRecoveryCode(value))
    .digest("hex");
}

export function generateRecoveryCodes(
  count = RECOVERY_CODE_COUNT,
): string[] {
  const codes: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const bytes = randomBytes(RECOVERY_LENGTH);
    let raw = "";
    for (const byte of bytes) {
      raw += RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return codes;
}

/**
 * Devuelve los hashes restantes si el código coincide, o `null` si no.
 * El código usado se elimina para que no pueda reutilizarse.
 */
export function consumeRecoveryCode(
  stored: string,
  input: unknown,
): string[] | null {
  if (typeof input !== "string") return null;
  const normalized = normalizeRecoveryCode(input);
  if (normalized.length !== RECOVERY_LENGTH) return null;

  const target = Buffer.from(hashRecoveryCode(input), "hex");
  const hashes = stored.split(",").filter(Boolean);

  let matched = false;
  const remaining: string[] = [];
  for (const hash of hashes) {
    const candidate = Buffer.from(hash, "hex");
    if (
      !matched &&
      candidate.length === target.length &&
      timingSafeEqual(candidate, target)
    ) {
      matched = true;
      continue;
    }
    remaining.push(hash);
  }

  return matched ? remaining : null;
}
