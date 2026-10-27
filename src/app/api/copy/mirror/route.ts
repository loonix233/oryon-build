import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureMirrorRuntime } from "@/lib/copy/mirror";
import { sourceHealth, SourceBridgeError } from "@/lib/copy/source";

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

async function loadSource() {
  try {
    const health = await sourceHealth();
    return {
      ok: true as const,
      account: health.account,
      positions: health.positions,
    };
  } catch (error) {
    return {
      ok: false as const,
      error:
        error instanceof SourceBridgeError
          ? error.message
          : "El puente de origen no responde.",
    };
  }
}

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  ensureMirrorRuntime();

  const [link, orders, source] = await Promise.all([
    prisma.mirrorLink.findUnique({ where: { userId: user.id } }),
    prisma.mirrorOrder.findMany({
      where: { link: { userId: user.id } },
      orderBy: { openedAt: "desc" },
      take: 20,
    }),
    loadSource(),
  ]);

  return Response.json({
    ok: true,
    link,
    orders,
    source: source.ok
      ? {
          ok: true,
          login: source.account?.login ?? null,
          server: source.account?.server ?? "",
          equity: source.account?.equity ?? 0,
          currency: source.account?.currency ?? "",
          positions: source.positions,
        }
      : { ok: false, error: source.error },
  });
}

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
    allowReal?: unknown;
    riskPct?: unknown;
    maxPositions?: unknown;
    maxDailyLossPct?: unknown;
  };

  if (payload.enabled === true) {
    const source = await loadSource();
    if (!source.ok) {
      return Response.json(
        {
          ok: false,
          error: `No se puede activar el espejo: ${source.error}`,
        },
        { status: 409 },
      );
    }
  }

  const link = await prisma.mirrorLink.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      enabled: payload.enabled === true,
      allowReal: payload.allowReal === true,
      riskPct: clamp(payload.riskPct, 0.1, 10, 1),
      maxPositions: Math.round(clamp(payload.maxPositions, 1, 10, 3)),
      maxDailyLossPct: clamp(payload.maxDailyLossPct, 0.5, 50, 3),
    },
    update: {
      ...(payload.enabled !== undefined
        ? { enabled: payload.enabled === true }
        : {}),
      ...(payload.allowReal !== undefined
        ? { allowReal: payload.allowReal === true }
        : {}),
      ...(payload.riskPct !== undefined
        ? { riskPct: clamp(payload.riskPct, 0.1, 10, 1) }
        : {}),
      ...(payload.maxPositions !== undefined
        ? { maxPositions: Math.round(clamp(payload.maxPositions, 1, 10, 3)) }
        : {}),
      ...(payload.maxDailyLossPct !== undefined
        ? { maxDailyLossPct: clamp(payload.maxDailyLossPct, 0.5, 50, 3) }
        : {}),
    },
  });

  ensureMirrorRuntime();
  return Response.json({ ok: true, link });
}

export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await prisma.mirrorLink.updateMany({
    where: { userId: user.id },
    data: { enabled: false },
  });

  return Response.json({ ok: true });
}
