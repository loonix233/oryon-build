import { prisma } from "@/lib/db";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import {
  hashSecret,
  isPairingCode,
  newRunnerToken,
  normalizePairingCode,
} from "@/lib/runner/pairing";

/**
 * El PC canjea el código que muestra la web y recibe su token de ejecutor.
 *
 * Ruta pública a propósito: el PC no tiene sesión de navegador. Se protege con
 * un código corto, de un solo uso, que caduca a los 10 minutos y con un límite
 * de intentos por IP.
 */
export async function POST(request: Request) {
  const limit = checkRateLimit(`runner-pair:${clientKey(request)}`, {
    limit: 10,
    windowMs: 10 * 60_000,
  });
  if (!limit.allowed) {
    return Response.json(
      {
        ok: false,
        error: `Demasiados intentos. Espera ${limit.retryAfterSeconds} s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const code =
    typeof (body as { code?: unknown }).code === "string"
      ? normalizePairingCode((body as { code: string }).code)
      : "";

  if (!isPairingCode(code)) {
    return Response.json(
      { ok: false, error: "El código no tiene el formato correcto." },
      { status: 400 },
    );
  }

  const owner = await prisma.user.findFirst({
    where: {
      pairingCodeHash: hashSecret(code),
      pairingExpiresAt: { gt: new Date() },
    },
    select: { id: true },
  });

  if (!owner) {
    return Response.json(
      {
        ok: false,
        error:
          "El código no es válido o ha caducado. Genera uno nuevo en la web.",
      },
      { status: 400 },
    );
  }

  const token = newRunnerToken();
  await prisma.user.update({
    where: { id: owner.id },
    data: {
      runnerTokenHash: hashSecret(token),
      runnerPairedAt: new Date(),
      pairingCodeHash: "",
      pairingExpiresAt: null,
    },
  });

  return Response.json({ ok: true, token });
}
