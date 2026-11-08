import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { stopDeployment } from "@/lib/live/runtime";
import { ensureLiveSchema } from "@/lib/persistence/live";
import { limitUserAction } from "@/lib/rate-limit";

/** Detiene un piloto completo y cierra las posiciones que tenga abiertas. */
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

  await ensureLiveSchema();

  const deployments = await prisma.deployment.findMany({
    where: {
      userId: user.id,
      botName,
      status: { in: ["running", "error"] },
    },
    select: { id: true },
  });

  let stopped = 0;
  const errors: string[] = [];

  for (const deployment of deployments) {
    try {
      await stopDeployment(deployment.id, {
        closePosition: true,
        reason: "piloto detenido",
      });
      stopped += 1;
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : "no se pudo detener un mercado",
      );
    }
  }

  return Response.json({ ok: true, stopped, errors });
}
