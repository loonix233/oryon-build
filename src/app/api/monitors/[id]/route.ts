import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { updateMonitorSchema } from "@/lib/monitors/schema";
import { nextRunAt } from "@/lib/monitors/runner";

async function ownedMonitor(userId: string, id: string) {
  return prisma.strategyMonitor.findFirst({
    where: { id, userId },
    select: {
      id: true,
      enabled: true,
      frequency: true,
      hourUtc: true,
      weekday: true,
      nextRunAt: true,
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  const { id } = await context.params;
  const monitor = await ownedMonitor(user.id, id);
  if (!monitor) {
    return Response.json(
      { ok: false, error: "El monitor no existe." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const parsed = updateMonitorSchema.safeParse(body);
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
  const frequency = input.frequency ?? monitor.frequency;
  const hourUtc = input.hourUtc ?? monitor.hourUtc;
  const weekday = input.weekday ?? monitor.weekday;
  const enabled = input.enabled ?? monitor.enabled;
  const scheduleChanged =
    input.frequency !== undefined ||
    input.hourUtc !== undefined ||
    input.weekday !== undefined ||
    input.enabled === true;

  const updated = await prisma.strategyMonitor.update({
    where: { id: monitor.id },
    data: {
      ...input,
      ...(scheduleChanged
        ? {
            nextRunAt: nextRunAt({
              frequency,
              hourUtc,
              weekday,
            }),
          }
        : {}),
      ...(enabled ? {} : { nextRunAt: null }),
    },
    select: { id: true, enabled: true, nextRunAt: true },
  });

  return Response.json({ ok: true, monitor: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  const { id } = await context.params;
  const deleted = await prisma.strategyMonitor.deleteMany({
    where: { id, userId: user.id },
  });

  if (deleted.count === 0) {
    return Response.json(
      { ok: false, error: "El monitor no existe." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true });
}
