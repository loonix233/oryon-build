import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { runnerViews } from "@/lib/runner/view";
import { ensureRunnerWatchdog } from "@/lib/runner/watchdog";

async function payloadFor(userId: string) {
  const [bot, info, strategies] = await Promise.all([
    prisma.remoteBot.findUnique({ where: { userId } }),
    prisma.runnerInfo.findUnique({ where: { userId } }),
    prisma.runnerStrategy.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: {
        versionId: true,
        strategyName: true,
        version: true,
        definition: true,
      },
    }),
  ]);

  return runnerViews({ bot, info, strategies });
}

/** Configuración del bot remoto y estado del PC. */
export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  ensureRunnerWatchdog();
  return Response.json({ ok: true, ...(await payloadFor(user.id)) });
}

/** Guarda lo que debe ejecutar el PC (o apágalo). */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as {
    enabled?: unknown;
    versionId?: unknown;
    symbols?: unknown;
    riskPct?: unknown;
    maxDailyLossPct?: unknown;
  };

  const enabled = payload.enabled === true;
  const versionId =
    typeof payload.versionId === "string" ? payload.versionId.slice(0, 60) : "";
  const symbols = Array.isArray(payload.symbols)
    ? [...new Set(
        payload.symbols
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean),
      )].slice(0, 24)
    : [];

  if (enabled && !versionId) {
    return Response.json(
      { ok: false, error: "Elige una estrategia de tu PC." },
      { status: 400 },
    );
  }
  if (enabled && symbols.length === 0) {
    return Response.json(
      { ok: false, error: "Selecciona al menos un mercado." },
      { status: 400 },
    );
  }

  const strategy = versionId
    ? await prisma.runnerStrategy.findUnique({
        where: { userId_versionId: { userId: user.id, versionId } },
        select: { strategyName: true },
      })
    : null;

  if (enabled && !strategy) {
    return Response.json(
      {
        ok: false,
        error:
          "Esa estrategia ya no está publicada por tu PC. Abre Oryon en el PC y vuelve a intentarlo.",
      },
      { status: 409 },
    );
  }

  const riskPct =
    typeof payload.riskPct === "number" && Number.isFinite(payload.riskPct)
      ? Math.min(20, Math.max(0.1, payload.riskPct))
      : 3;
  const maxDailyLossPct =
    typeof payload.maxDailyLossPct === "number" &&
    Number.isFinite(payload.maxDailyLossPct)
      ? Math.min(20, Math.max(0.1, payload.maxDailyLossPct))
      : 3;

  const data = {
    enabled,
    versionId,
    strategyName: strategy?.strategyName ?? "",
    symbols: JSON.stringify(symbols),
    riskPct,
    maxDailyLossPct,
  };

  await prisma.remoteBot.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });
  if (enabled) ensureRunnerWatchdog();

  return Response.json({ ok: true, ...(await payloadFor(user.id)) });
}
