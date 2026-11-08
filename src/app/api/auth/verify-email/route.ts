import {
  consumeEmailToken,
  findEmailToken,
  pruneEmailTokens,
} from "@/lib/auth/email-tokens";
import { prisma } from "@/lib/db";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkTokenActionAttempt } from "@/lib/security/auth-rate-limit";

export async function POST(request: Request) {
  const limit = await checkTokenActionAttempt(request, "verify");
  if (!limit.allowed) {
    return tooManyResponse(limit.retryAfterSeconds);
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

  const payload = body as { token?: unknown };
  const token = typeof payload.token === "string" ? payload.token : "";

  const found = await findEmailToken(token, "verify");
  if (!found) {
    return Response.json(
      {
        ok: false,
        error: "El enlace no es válido o ha caducado. Pide otro desde tu cuenta.",
      },
      { status: 400 },
    );
  }

  const consumed = await consumeEmailToken(found.id);
  if (!consumed) {
    return Response.json(
      { ok: false, error: "Este enlace ya se ha usado." },
      { status: 400 },
    );
  }

  await prisma.user.update({
    where: { id: found.userId },
    data: { emailVerifiedAt: new Date() },
  });

  await pruneEmailTokens();

  return Response.json({ ok: true });
}
