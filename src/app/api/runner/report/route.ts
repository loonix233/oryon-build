import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { authorizeRunner } from "@/lib/runner/auth";
import {
  ensureRunnerWatchdog,
  noteRunnerHeartbeat,
} from "@/lib/runner/watchdog";
import { coerceTesterReport } from "@/lib/strategy/tester";
import { applyTesterResult } from "@/lib/tester/store";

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
 * El PC cuenta qué está pasando: latido, despliegues, estrategias guardadas y
 * resultados del Strategy Tester. Así el navegador puede mostrar el estado real
 * y elegir una estrategia sin duplicar la base de datos del escritorio.
 */
export async function POST(request: Request) {
  const auth = await authorizeRunner(request);
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  ensureRunnerWatchdog();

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
    tester?: unknown;
  };

  // Resultado de una prueba. Puede llegar solo, sin latido.
  if (payload.tester && typeof payload.tester === "object") {
    const incoming = payload.tester as {
      jobId?: unknown;
      ok?: unknown;
      error?: unknown;
      report?: unknown;
      reportHtml?: unknown;
    };
    const jobId = text(incoming.jobId, 60);
    if (!jobId) {
      return Response.json(
        { ok: false, error: "Falta el identificador del trabajo." },
        { status: 400 },
      );
    }

    const saved = await applyTesterResult(
      {
        jobId,
        ok: incoming.ok === true,
        error: text(incoming.error, 1_500),
        report: coerceTesterReport(incoming.report),
        reportHtml: text(incoming.reportHtml, 2_000_000),
      },
      auth.userId,
    );

    if (!saved.ok) {
      return Response.json(saved, { status: 404 });
    }
  }

  const hasHeartbeat =
    payload.host !== undefined ||
    payload.account !== undefined ||
    payload.equity !== undefined ||
    payload.running !== undefined ||
    payload.lastError !== undefined;

  if (hasHeartbeat) {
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

    const heartbeat = {
      lastSeenAt: new Date(),
      host: text(payload.host, 120),
      account: text(payload.account, 120),
      equity: number(payload.equity),
      running: JSON.stringify(deployments),
      lastError: text(payload.lastError, 500),
    };

    await prisma.runnerInfo.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, ...heartbeat },
      update: heartbeat,
    });
    noteRunnerHeartbeat(auth.userId);
  }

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
