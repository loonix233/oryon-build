import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { hashSecret } from "@/lib/runner/pairing";

/**
 * Autorización del PC que ejecuta los bots.
 *
 * La web no puede hablar con MetaTrader, así que el PC llama a la web con el
 * token que recibió al emparejarse (`runner.json`). En la base solo vive su
 * hash. También se acepta `ORYON_RUNNER_TOKEN` para instalaciones antiguas o
 * para fijar el token a mano.
 */
export type RunnerAuth =
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string };

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** La instalación es de un solo usuario: se resuelve la cuenta propietaria. */
async function ownerUserId(): Promise<string | null> {
  const email = (process.env.ORYON_ALLOWED_EMAIL ?? "").trim().toLowerCase();
  const user = email
    ? await prisma.user.findUnique({ where: { email }, select: { id: true } })
    : await prisma.user.findFirst({
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
  return user?.id ?? null;
}

export async function authorizeRunner(request: Request): Promise<RunnerAuth> {
  const header = request.headers.get("authorization") ?? "";
  const given = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : (request.headers.get("x-oryon-runner") ?? "").trim();

  if (given.length >= 24) {
    // Token emitido al emparejar: se busca por hash, sin comparar en claro.
    const device = await prisma.user.findFirst({
      where: { runnerTokenHash: hashSecret(given) },
      select: { id: true },
    });
    if (device) return { ok: true, userId: device.id };
  }

  const envToken = (process.env.ORYON_RUNNER_TOKEN ?? "").trim();
  if (envToken.length < 24) {
    return {
      ok: false,
      status: given ? 401 : 503,
      error: given
        ? "Token de ejecutor no válido. Vuelve a emparejar el PC."
        : "El control remoto no está configurado: empareja tu PC desde el piloto.",
    };
  }

  if (!given || !safeEqual(given, envToken)) {
    return {
      ok: false,
      status: 401,
      error: "Token de ejecutor no válido.",
    };
  }

  const userId = await ownerUserId();
  if (!userId) {
    return {
      ok: false,
      status: 409,
      error:
        "La web todavía no tiene cuenta. Entra una vez con tu correo y vuelve a intentarlo.",
    };
  }

  return { ok: true, userId };
}
