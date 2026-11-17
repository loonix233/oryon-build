import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Validación de URLs que el servidor va a pedir por su cuenta.
 *
 * Evita SSRF en las dos entradas configurables por el usuario: la URL base de
 * la IA y la URL del webhook de avisos. En la app de escritorio se permite
 * loopback/LAN para Ollama, LM Studio o un webhook local; en la web de
 * producción solo se permiten hosts públicos.
 */

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "169.254.169.254",
  "100.100.100.200",
  "fd00:ec2::254",
]);

const CACHE_MS = 5 * 60_000;
const cache = new Map<string, { at: number; addresses: string[] }>();

export function allowPrivateNetwork(): boolean {
  return (
    process.env.ORYON_DESKTOP_AUTOLOGIN === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(raw: string): boolean {
  const ip = raw.toLowerCase();
  if (ip === "::1" || ip === "::") return true;
  if (/^(fc|fd)[0-9a-f]{2}:/.test(ip)) return true;
  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true;
  if (ip.startsWith("::ffff:")) return isPrivateIpv4(ip.slice(7));
  return false;
}

function isPrivateIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

function blockedHostname(host: string): boolean {
  const value = host.toLowerCase().replace(/\.$/, "");
  return (
    BLOCKED_HOSTS.has(value) ||
    value.endsWith(".localhost") ||
    value.endsWith(".local") ||
    value.endsWith(".internal")
  );
}

async function resolveHost(host: string): Promise<string[]> {
  const cached = cache.get(host);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.addresses;

  const records = await lookup(host, { all: true, verbatim: true });
  const addresses = records.map((record) => record.address);
  cache.set(host, { at: Date.now(), addresses });
  return addresses;
}

export async function assertSafeRemoteUrl(
  raw: string,
  options: { allowLocal?: boolean } = {},
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("La URL no es válida.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("La URL debe usar http:// o https://.");
  }
  if (url.username || url.password) {
    throw new Error("La URL no puede llevar usuario ni contraseña.");
  }

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (blockedHostname(host)) {
    throw new Error("Esa dirección interna no está permitida.");
  }

  const allowLocal = options.allowLocal === true;
  if (isIP(host)) {
    if (!allowLocal && isPrivateIp(host)) {
      throw new Error("Esa dirección privada o local no está permitida.");
    }
    return url;
  }

  let addresses: string[];
  try {
    addresses = await resolveHost(host);
  } catch {
    throw new Error("No se pudo resolver el dominio de la URL.");
  }

  if (
    addresses.length === 0 ||
    (!allowLocal && addresses.some((address) => isPrivateIp(address)))
  ) {
    throw new Error("La URL apunta a una dirección privada o local.");
  }

  return url;
}
