import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { installStrategyInMt5 } from "@/lib/desktop/mt5-install";
import { limitUserAction } from "@/lib/rate-limit";
import { timeframeSchema, validateStrategy } from "@/lib/strategy/schema";

/**
 * Copia la estrategia al MetaTrader 5 de este PC y la compila.
 *
 * Solo tiene sentido en la app de escritorio: en Vercel no hay terminal local.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "strategy-mt5",
    30,
    10 * 60_000,
    "Has instalado demasiadas estrategias seguidas. Espera un momento.",
  );
  if (limited) return limited;

  if (process.platform !== "win32") {
    return Response.json(
      { ok: false, error: "Solo disponible en la app de escritorio de Windows." },
      { status: 400 },
    );
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as
    | { versionId?: unknown; timeframe?: unknown }
    | null;
  const versionId = typeof body?.versionId === "string" ? body.versionId : "";
  const requestedTimeframe = timeframeSchema.safeParse(body?.timeframe);

  const version = await prisma.strategyVersion.findFirst({
    where: {
      strategyId: id,
      strategy: { userId: user.id },
      ...(versionId ? { id: versionId } : {}),
    },
    orderBy: { version: "desc" },
    select: {
      definition: true,
      version: true,
      strategy: { select: { name: true } },
    },
  });

  if (!version) {
    return Response.json(
      { ok: false, error: "La versión ya no existe." },
      { status: 404 },
    );
  }

  const validation = validateStrategy(version.definition);
  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        error: "La definición guardada no es válida.",
        issues: validation.errors,
      },
      { status: 422 },
    );
  }

  const result = await installStrategyInMt5(
    requestedTimeframe.success
      ? { ...validation.strategy, timeframe: requestedTimeframe.data }
      : validation.strategy,
    version.version,
  );

  return Response.json(
    {
      ok: result.ok,
      compiled: result.compiled,
      path: result.path,
      message: result.message,
      error: result.error,
    },
    { status: result.ok ? 200 : 400 },
  );
}
