import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureRuntime, startDeployment } from "@/lib/live/runtime";
import { limitUserAction } from "@/lib/rate-limit";

/** Reanuda todos los despliegues parados de un piloto. */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "live-bot",
    30,
    60_000,
    "Demasiadas órdenes seguidas sobre los bots. Espera un momento.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const botName =
    typeof (body as { botName?: unknown }).botName === "string"
      ? ((body as { botName: string }).botName ?? "").trim()
      : "";

  if (!botName) {
    return Response.json(
      { ok: false, error: "Falta el nombre del piloto." },
      { status: 400 },
    );
  }

  await ensureRuntime();

  const deployments = await prisma.deployment.findMany({
    where: { userId: user.id, botName },
    select: { id: true, status: true },
  });

  if (deployments.length === 0) {
    return Response.json(
      { ok: false, error: "El piloto no existe." },
      { status: 404 },
    );
  }

  let started = 0;
  const errors: string[] = [];

  for (const deployment of deployments) {
    if (deployment.status === "running") continue;
    try {
      await startDeployment(deployment.id);
      started += 1;
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : "No se pudo reanudar un mercado.",
      );
    }
  }

  return Response.json({ ok: errors.length === 0, started, errors });
}
