import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { createMonitorSchema } from "@/lib/monitors/schema";
import { nextRunAt } from "@/lib/monitors/runner";

const MAX_MONITORS = 25;

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  const monitors = await prisma.strategyMonitor.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      strategy: { select: { name: true } },
      runs: { orderBy: { startedAt: "desc" }, take: 5 },
    },
  });

  return Response.json({ ok: true, monitors });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const parsed = createMonitorSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: "Configuración del monitor no válida.",
        issues: parsed.error.issues.map((issue) => issue.message),
      },
      { status: 422 },
    );
  }

  const input = parsed.data;
  const strategy = await prisma.strategy.findFirst({
    where: { id: input.strategyId, userId: user.id },
    select: { id: true, name: true },
  });
  if (!strategy) {
    return Response.json(
      { ok: false, error: "La estrategia no existe." },
      { status: 404 },
    );
  }

  const version = await prisma.strategyVersion.findFirst({
    where: {
      strategyId: strategy.id,
      ...(input.versionId ? { id: input.versionId } : {}),
    },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  if (!version) {
    return Response.json(
      { ok: false, error: "La versión no existe en esta estrategia." },
      { status: 404 },
    );
  }

  const count = await prisma.strategyMonitor.count({
    where: { userId: user.id },
  });
  if (count >= MAX_MONITORS) {
    return Response.json(
      {
        ok: false,
        error: `Puedes vigilar hasta ${MAX_MONITORS} estrategias a la vez.`,
      },
      { status: 409 },
    );
  }

  const created = await prisma.strategyMonitor.create({
    data: {
      userId: user.id,
      strategyId: strategy.id,
      versionId: version.id,
      name: input.name || strategy.name,
      frequency: input.frequency,
      hourUtc: input.hourUtc,
      weekday: input.weekday,
      dataSource: input.dataSource,
      bars: input.bars,
      alertOnRegimeChange: input.alertOnRegimeChange,
      maxDrawdownPct: input.maxDrawdownPct,
      minNetProfitPct: input.minNetProfitPct,
      minWinRatePct: input.minWinRatePct,
      nextRunAt: nextRunAt({
        frequency: input.frequency,
        hourUtc: input.hourUtc,
        weekday: input.weekday,
      }),
    },
    select: { id: true, name: true, nextRunAt: true },
  });

  return Response.json({ ok: true, monitor: created }, { status: 201 });
}
