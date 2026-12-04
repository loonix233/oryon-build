import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkQuota, quotaResponse } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { deleteAllStrategies, saveStrategy } from "@/lib/persistence/mutations";
import { validateStrategy } from "@/lib/strategy/schema";
import { enqueueTesterJob } from "@/lib/tester/store";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as {
    strategyId?: unknown;
    definition?: unknown;
    name?: unknown;
    message?: unknown;
  };

  if (typeof payload.strategyId !== "string" || !payload.strategyId) {
    const quota = await checkQuota(user.id, "strategies", 1);
    if (!quota.allowed) return quotaResponse(quota);
  }

  const result = await saveStrategy(user.id, {
    strategyId:
      typeof payload.strategyId === "string" ? payload.strategyId : null,
    definition: payload.definition,
    name: typeof payload.name === "string" ? payload.name : undefined,
    message: typeof payload.message === "string" ? payload.message : undefined,
  });

  // Cada versión guardada se prueba sola en el Strategy Tester. Si el PC está
  // apagado, el trabajo espera en la cola; no bloquea el guardado.
  let testerJobId: string | null = null;
  if (result.ok) {
    const validation = validateStrategy(payload.definition);
    if (validation.ok) {
      // Los despliegues de esta estrategia siguen la versión recién guardada
      // (reglas y temporalidad), para que el cambio se aplique en MT5 sin
      // tener que volver a desplegar a mano.
      await prisma.deployment.updateMany({
        where: {
          userId: user.id,
          version: { strategyId: result.strategyId },
        },
        data: {
          versionId: result.versionId,
          timeframe: validation.strategy.timeframe,
          lastBarTime: null,
          lastDecision: "Estrategia actualizada; esperando vela",
        },
      });

      const enqueued = await enqueueTesterJob({
        userId: user.id,
        versionId: result.versionId,
        definition: { ...validation.strategy, name: result.name },
      });
      testerJobId = enqueued.jobId ?? null;
    }
  }

  return Response.json(
    { ...result, testerJobId },
    { status: result.ok ? 200 : 422 },
  );
}

/** Borra todas las estrategias del usuario y todo lo que cuelga de ellas. */
export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const result = await deleteAllStrategies(user.id);
  return Response.json(result);
}
