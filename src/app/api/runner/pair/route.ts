import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import {
  PAIRING_TTL_MS,
  hashSecret,
  newPairingCode,
  normalizePairingCode,
} from "@/lib/runner/pairing";

/**
 * Genera un código para vincular el PC con esta cuenta.
 *
 * El navegador lo muestra y la app de escritorio lo canjea en
 * `/api/runner/pair/redeem`. Solo se guarda el hash y caduca a los 10 minutos.
 */
export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const code = newPairingCode();
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      pairingCodeHash: hashSecret(normalizePairingCode(code)),
      pairingExpiresAt: expiresAt,
    },
  });

  return Response.json({ ok: true, code, expiresAt: expiresAt.toISOString() });
}

/** Desvincula el PC actual: sus peticiones dejan de ser válidas. */
export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      runnerTokenHash: "",
      runnerPairedAt: null,
      pairingCodeHash: "",
      pairingExpiresAt: null,
    },
  });

  return Response.json({ ok: true });
}
