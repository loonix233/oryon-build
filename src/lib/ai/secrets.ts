import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Cifrado de claves de IA en reposo.
 *
 * La clave se deriva de `ORYON_SECRET` si existe. En la app de escritorio (o
 * en local) se genera un secreto por instalación en `.oryon/ai-secret`; así la
 * base de datos no guarda la clave del proveedor en texto claro.
 */

const PREFIX = "v1";
let cachedKey: Buffer | null = null;

function deriveKey(secret: string): Buffer {
  const trimmed = secret.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  return scryptSync(trimmed, "oryon-ai-secret", 32);
}

function secretKey(): Buffer {
  if (cachedKey) return cachedKey;

  const fromEnv = process.env.ORYON_SECRET?.trim();
  if (fromEnv) {
    cachedKey = deriveKey(fromEnv);
    return cachedKey;
  }

  const directory = process.env.ORYON_DATA_DIR?.trim()
    ? process.env.ORYON_DATA_DIR.trim()
    : join(process.cwd(), ".oryon");
  const file = join(directory, "ai-secret");

  try {
    if (existsSync(file)) {
      const saved = readFileSync(file, "utf8").trim();
      if (/^[a-f0-9]{64}$/i.test(saved)) {
        cachedKey = Buffer.from(saved, "hex");
        return cachedKey;
      }
    }

    const generated = randomBytes(32);
    mkdirSync(directory, { recursive: true });
    writeFileSync(file, generated.toString("hex"), { mode: 0o600 });
    cachedKey = generated;
    return cachedKey;
  } catch {
    // Si el sistema de archivos es de solo lectura, al menos no rompemos la
    // app: la clave queda ligada a este proceso y la configuración se puede
    // volver a guardar más adelante.
    cachedKey = deriveKey(`fallback:${process.cwd()}`);
    return cachedKey;
  }
}

export function encryptSecret(value: string): string {
  const clean = value.trim();
  if (!clean) return "";

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);

  return [
    PREFIX,
    iv.toString("hex"),
    cipher.getAuthTag().toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

export function decryptSecret(value: string): string {
  const clean = value.trim();
  if (!clean) return "";

  // Compatibilidad con valores antiguos guardados sin cifrar.
  if (!clean.startsWith(`${PREFIX}:`)) return clean;

  const parts = clean.split(":");
  if (parts.length !== 4) return "";
  const [, ivHex, tagHex, dataHex] = parts;

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      secretKey(),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}
