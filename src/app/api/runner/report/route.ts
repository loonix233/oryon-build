import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { authorizeRunner } from "@/lib/runner/auth";

interface IncomingDeployment {
  symbol?: unknown;
  status?: unknown;
  lastTickAt?: unknown;
  openOrders?: unknown;
  closedPnl?: unknown;
  lastError?: unknown;
}

interface IncomingStrategy {
  versionId?: unknown;
  strategyName?: unknown;
  version?: unknown;
  definition?: unknown;
}

function text(value: unknown, max = 200): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * El PC cuenta qué está pasando: latido, despliegues y estrategias guardadas.
 * Así el navegador puede mostrar el estado real y elegir una estrategia sin
 * tener que duplicar la base de datos del escritorio.
 */
export async function POST(request: Request) {
  const auth = await authorizeRunner(request);
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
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

  const payload = body as {
    host?: unknown;
    account?: unknown;
    equity?: unknown;
    running?: unknown;
    lastError?: unknown;
    strategies?: unknown;
  };

  const deployments = Array.isArray(payload.running)
    ? (payload.running as IncomingDeployment[]).slice(0, 40).map((item) => ({
        symbol: text(item.symbol, 40),
        status: text(item.status, 20),
        lastTickAt: text(item.lastTickAt, 40),
        openOrders: number(item.openOrders),
        closedPnl: number(item.closedPnl),
        lastError: text(item.lastError, 300),
      }))
    : [];

  await prisma.runnerInfo.upsert({
    where: { userId: auth.userId },
    create: {
      userId: auth.userId,
      lastSeenAt: new Date(),
      host: text(payload.host, 120),
      account: text(payload.account, 120),
      equity: number(payload.equity),
      running: JSON.stringify(deployments),
      lastError: text(payload.lastError, 500),
    },
    update: {
      lastSeenAt: new Date(),
      host: text(payload.host, 120),
      account: text(payload.account, 120),
      equity: number(payload.equity),
      running: JSON.stringify(deployments),
      lastError: text(payload.lastError, 500),
    },
  });

  const strategies = Array.isArray(payload.strategies)
    ? (payload.strategies as IncomingStrategy[]).slice(0, 60)
    : [];

  for (const strategy of strategies) {
    const versionId = text(strategy.versionId, 60);
    if (!versionId) continue;
    if (
      typeof strategy.definition !== "object" ||
      strategy.definition === null ||
      Array.isArray(strategy.definition)
    ) {
      continue;
    }

    const data = {
      strategyName: text(strategy.strategyName, 120),
      version: Math.max(1, Math.round(number(strategy.version))),
      definition: strategy.definition as Prisma.InputJsonValue,
    };

    await prisma.runnerStrategy.upsert({
      where: {
        userId_versionId: { userId: auth.userId, versionId },
      },
      create: { userId: auth.userId, versionId, ...data },
      update: data,
    });
  }

  return Response.json({ ok: true });
}
