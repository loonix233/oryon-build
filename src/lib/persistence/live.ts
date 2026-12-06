import { prisma } from "@/lib/db";
import { stopTimer, waitForIdle } from "@/lib/live/runtime";
import { toNumber, toNumberOrNull } from "@/lib/money";
import { symbolMatchesStrategy } from "@/lib/live/symbols";
import { clampDailyLossPct, clampRiskPct } from "@/lib/risk/limits";
import {
  clampCloseAtR,
  clampMaxOpenPositions,
  clampSizingValue,
  clampStopLossX,
  normalizeSizingMode,
  type DeploymentSizingMode,
} from "@/lib/live/sizing";
import type { Strategy } from "@/lib/strategy/schema";

export type DeploymentStatus = "stopped" | "running" | "error";
export type DeploymentMode = "dry" | "live";

let liveSchemaReady = false;

/**
 * La app de escritorio conserva su base entre versiones. Este `ALTER`
 * idempotente añade la columna del piloto sin obligar a reinstalar ni perder
 * datos. En Vercel el esquema ya llega actualizado por `prisma db push`.
 */
export async function ensureLiveSchema(): Promise<void> {
  if (liveSchemaReady) return;
  try {
    const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      'PRAGMA table_info("Deployment")',
    );
    if (!columns.some((column) => column.name === "botName")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "botName" TEXT NOT NULL DEFAULT \'\'',
      );
    }
    if (!columns.some((column) => column.name === "sizingMode")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "sizingMode" TEXT NOT NULL DEFAULT \'equityPct\'',
      );
    }
    if (!columns.some((column) => column.name === "fixedAmount")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "fixedAmount" REAL NOT NULL DEFAULT 0',
      );
    }
    if (!columns.some((column) => column.name === "fixedLots")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "fixedLots" REAL NOT NULL DEFAULT 0',
      );
    }
    if (!columns.some((column) => column.name === "maxOpenPositions")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "maxOpenPositions" INTEGER NOT NULL DEFAULT 1',
      );
    }
    if (!columns.some((column) => column.name === "closeAtR")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "closeAtR" REAL NOT NULL DEFAULT 0',
      );
    }
    if (!columns.some((column) => column.name === "direction")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "direction" TEXT NOT NULL DEFAULT \'auto\'',
      );
    }
    if (!columns.some((column) => column.name === "entryMode")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "entryMode" TEXT NOT NULL DEFAULT \'signal\'',
      );
    }
    if (!columns.some((column) => column.name === "lossTimeStopBars")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "lossTimeStopBars" INTEGER NOT NULL DEFAULT 0',
      );
    }
    if (!columns.some((column) => column.name === "description")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "description" TEXT NOT NULL DEFAULT \'\'',
      );
    }
    if (!columns.some((column) => column.name === "stopLossX")) {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "Deployment" ADD COLUMN "stopLossX" REAL NOT NULL DEFAULT 0',
      );
    }
  } catch {
    // En Postgres (Vercel) el esquema ya llega actualizado por `prisma db push`.
  }
  liveSchemaReady = true;
}

export interface LiveDeploymentSummary {
  id: string;
  status: DeploymentStatus;
  mode: DeploymentMode;
  symbol: string;
  timeframe: string;
  botName: string;
  description: string;
  magic: number;
  riskPct: number;
  /** auto = largos y cortos; long = solo compra; short = solo venta. */
  direction: "auto" | "long" | "short";
  /** signal = espera señal; everyCandle = abre hasta el máximo en cada vela. */
  entryMode: "signal" | "everyCandle";
  /** Velas tras las que se cierra si sigue en pérdidas (0 = desactivado). */
  lossTimeStopBars: number;
  sizingMode: DeploymentSizingMode;
  fixedAmount: number;
  fixedLots: number;
  maxOpenPositions: number;
  closeAtR: number;
  stopLossX: number;
  maxDailyLossPct: number;
  allowReal: boolean;
  timeFilter: {
    enabled: boolean;
    days?: number[];
    startHourUtc?: number;
    endHourUtc?: number;
    sessions?: string[];
  } | null;
  strategyId: string;
  strategyName: string;
  versionId: string;
  version: number;
  lastTickAt: Date | null;
  lastError: string;
  lastDecision: string;
  startedAt: Date | null;
  stoppedAt: Date | null;
  createdAt: Date;
  equity: number | null;
  balance: number | null;
  openPnl: number | null;
  openOrders: number;
  closedPnl: number;
  closedTrades: number;
  /** Operaciones cerradas con beneficio (para el acierto real). */
  closedWins: number;
}

export interface LiveEventRow {
  id: string;
  level: string;
  message: string;
  createdAt: Date;
}

export interface LiveOrderRow {
  id: string;
  ticket: string;
  side: string;
  volume: number;
  entryPrice: number;
  exitPrice: number | null;
  sl: number | null;
  tp: number | null;
  pnl: number | null;
  status: string;
  reason: string;
  openedAt: Date;
  closedAt: Date | null;
}

export interface LiveSnapshotRow {
  id: string;
  equity: number;
  balance: number;
  openPnl: number;
  createdAt: Date;
}

export interface LiveDeploymentDetail extends LiveDeploymentSummary {
  strategy: Strategy;
  events: LiveEventRow[];
  orders: LiveOrderRow[];
  snapshots: LiveSnapshotRow[];
}

function toSummary(
  row: {
    id: string;
    status: string;
    mode: string;
    symbol: string;
    timeframe: string;
    botName: string;
    description: string;
    magic: number;
    riskPct: number;
    direction: string;
    entryMode: string;
    lossTimeStopBars: number;
    sizingMode: string;
    fixedAmount: { toNumber(): number } | number;
    fixedLots: number;
    maxOpenPositions: number;
    closeAtR: number;
    stopLossX: number;
    maxDailyLossPct: number;
    allowReal: boolean;
    timeFilter: unknown;
    lastTickAt: Date | null;
    lastError: string;
    lastDecision: string;
    startedAt: Date | null;
    stoppedAt: Date | null;
    createdAt: Date;
    version: { id: string; version: number; strategy: { id: string; name: string } };
    snapshots: Array<{
      equity: { toNumber(): number } | number;
      balance: { toNumber(): number } | number;
      openPnl: { toNumber(): number } | number;
    }>;
    orders: Array<{ pnl: { toNumber(): number } | number | null; status: string }>;
  },
): LiveDeploymentSummary {
  const latest = row.snapshots[0] ?? null;
  const closed = row.orders.filter((order) => order.status === "closed");
  return {
    id: row.id,
    status: row.status as DeploymentStatus,
    mode: row.mode === "live" ? "live" : "dry",
    symbol: row.symbol,
    timeframe: row.timeframe,
    botName: row.botName,
    description: row.description ?? "",
    magic: row.magic,
    riskPct: row.riskPct,
    direction:
      row.direction === "long" || row.direction === "short"
        ? row.direction
        : "auto",
    entryMode: row.entryMode === "everyCandle" ? "everyCandle" : "signal",
    lossTimeStopBars: Number.isFinite(row.lossTimeStopBars)
      ? Math.max(0, Math.trunc(row.lossTimeStopBars))
      : 1,
    sizingMode: normalizeSizingMode(row.sizingMode),
    fixedAmount: toNumber(row.fixedAmount),
    fixedLots: row.fixedLots,
    maxOpenPositions: row.maxOpenPositions,
    closeAtR: row.closeAtR,
    stopLossX: row.stopLossX ?? 0,
    maxDailyLossPct: row.maxDailyLossPct,
    allowReal: row.allowReal,
    timeFilter:
      (row.timeFilter as {
        enabled: boolean;
        days?: number[];
        startHourUtc?: number;
        endHourUtc?: number;
        sessions?: string[];
      } | null) ?? null,
    strategyId: row.version.strategy.id,
    strategyName: row.version.strategy.name,
    versionId: row.version.id,
    version: row.version.version,
    lastTickAt: row.lastTickAt,
    lastError: row.lastError,
    lastDecision: row.lastDecision,
    startedAt: row.startedAt,
    stoppedAt: row.stoppedAt,
    createdAt: row.createdAt,
    equity: latest ? toNumber(latest.equity) : null,
    balance: latest ? toNumber(latest.balance) : null,
    openPnl: latest ? toNumber(latest.openPnl) : null,
    openOrders: row.orders.filter((order) => order.status === "open").length,
    closedPnl: closed.reduce((sum, order) => sum + toNumber(order.pnl), 0),
    closedTrades: closed.length,
    closedWins: closed.filter((order) => toNumber(order.pnl) > 0).length,
  };
}

const summaryInclude = {
  version: {
    select: {
      id: true,
      version: true,
      strategy: { select: { id: true, name: true } },
    },
  },
  snapshots: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { equity: true, balance: true, openPnl: true },
  },
  orders: {
    select: { pnl: true, status: true },
  },
} as const;

export async function listLiveDeployments(
  userId: string,
): Promise<LiveDeploymentSummary[]> {
  await ensureLiveSchema();
  const rows = await prisma.deployment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: summaryInclude,
  });
  return rows.map(toSummary);
}

export async function getLiveDeployment(
  userId: string,
  id: string,
): Promise<LiveDeploymentDetail | null> {
  await ensureLiveSchema();
  const row = await prisma.deployment.findFirst({
    where: { id, userId },
    include: {
      ...summaryInclude,
      version: {
        select: {
          id: true,
          version: true,
          definition: true,
          strategy: { select: { id: true, name: true } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 80,
        select: { id: true, level: true, message: true, createdAt: true },
      },
      orders: {
        orderBy: { openedAt: "desc" },
        take: 60,
        select: {
          id: true,
          ticket: true,
          side: true,
          volume: true,
          entryPrice: true,
          exitPrice: true,
          sl: true,
          tp: true,
          pnl: true,
          status: true,
          reason: true,
          openedAt: true,
          closedAt: true,
        },
      },
      snapshots: {
        orderBy: { createdAt: "desc" },
        take: 240,
        select: {
          id: true,
          equity: true,
          balance: true,
          openPnl: true,
          createdAt: true,
        },
      },
    },
  });

  if (!row) return null;

  // El detalle solo trae las 60 órdenes más recientes; el acierto real se
  // calcula sobre todas las operaciones cerradas del despliegue.
  const [closedAgg, closedWins] = await Promise.all([
    prisma.liveOrder.aggregate({
      where: { deploymentId: id, status: "closed", pnl: { not: null } },
      _sum: { pnl: true },
      _count: { _all: true },
    }),
    prisma.liveOrder.count({
      where: { deploymentId: id, status: "closed", pnl: { gt: 0 } },
    }),
  ]);
  const summary = toSummary(row);

  return {
    ...summary,
    closedTrades: closedAgg._count._all,
    closedPnl: toNumber(closedAgg._sum.pnl),
    closedWins,
    strategy: row.version.definition as unknown as Strategy,
    events: row.events,
    orders: row.orders.map((order) => ({
      ...order,
      volume: toNumber(order.volume),
      entryPrice: toNumber(order.entryPrice),
      exitPrice: toNumberOrNull(order.exitPrice),
      sl: toNumberOrNull(order.sl),
      tp: toNumberOrNull(order.tp),
      pnl: toNumberOrNull(order.pnl),
    })),
    snapshots: [...row.snapshots].reverse().map((snapshot) => ({
      ...snapshot,
      equity: toNumber(snapshot.equity),
      balance: toNumber(snapshot.balance),
      openPnl: toNumber(snapshot.openPnl),
    })),
  };
}

/** Genera un magic number libre para aislar las órdenes de este despliegue. */
async function nextMagic(): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = 100_000 + Math.floor(Math.random() * 900_000);
    const taken = await prisma.deployment.findFirst({
      where: { magic: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return 100_000 + (Date.now() % 900_000);
}

export type CreateDeploymentResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function createLiveDeployment(
  userId: string,
  input: {
    versionId: string;
    mode: DeploymentMode;
    symbol: string;
    timeframe?: Strategy["timeframe"];
    direction?: "auto" | "long" | "short";
    entryMode?: "signal" | "everyCandle";
    lossTimeStopBars?: number;
    riskPct: number;
    sizingMode?: DeploymentSizingMode;
    fixedAmount?: number;
    fixedLots?: number;
    maxOpenPositions?: number;
    closeAtR?: number;
    stopLossX?: number;
    maxDailyLossPct: number;
    allowReal: boolean;
    /** Vacío o ausente = despliegue suelto; con texto = grupo del piloto. */
    botName?: string;
  },
): Promise<CreateDeploymentResult> {
  await ensureLiveSchema();
  const version = await prisma.strategyVersion.findFirst({
    where: { id: input.versionId, strategy: { userId } },
    select: { id: true, definition: true },
  });
  if (!version) {
    return { ok: false, error: "La versión ya no existe." };
  }

  const strategy = version.definition as unknown as Strategy;
  const symbol = input.symbol.trim().toUpperCase();
  const botName = (input.botName ?? "").trim().slice(0, 80);
  if (!symbol) {
    return { ok: false, error: "Elige un símbolo del bróker." };
  }

  if (!botName && !symbolMatchesStrategy(strategy.symbol, symbol)) {
    return {
      ok: false,
      error: `El símbolo ${symbol} no corresponde a la estrategia, que se evalúa sobre ${strategy.symbol}. Elige la variante de tu bróker (por ejemplo ${strategy.symbol}.a).`,
    };
  }

  const riskPct = clampRiskPct(input.riskPct);
  const maxDailyLossPct = clampDailyLossPct(input.maxDailyLossPct);
  const mode: DeploymentMode = input.mode === "live" ? "live" : "dry";
  const sizingMode = normalizeSizingMode(input.sizingMode);
  const fixedAmount = clampSizingValue("fixedAmount", input.fixedAmount ?? 100);
  const fixedLots = clampSizingValue("fixedLots", input.fixedLots ?? 0.01);
  const maxOpenPositions = clampMaxOpenPositions(input.maxOpenPositions ?? 1);
  const closeAtR = clampCloseAtR(input.closeAtR ?? 0);
  const stopLossX = clampStopLossX(input.stopLossX ?? 0);

  const created = await prisma.deployment.create({
    data: {
      userId,
      versionId: version.id,
      status: "stopped",
      mode,
      symbol,
      botName,
      timeframe: input.timeframe ?? strategy.timeframe,
      direction: input.direction ?? "auto",
      entryMode: input.entryMode === "everyCandle" ? "everyCandle" : "signal",
      lossTimeStopBars:
        typeof input.lossTimeStopBars === "number" &&
        Number.isFinite(input.lossTimeStopBars)
          ? Math.max(0, Math.min(50, Math.trunc(input.lossTimeStopBars)))
          : 0,
      magic: await nextMagic(),
      riskPct,
      sizingMode,
      fixedAmount,
      fixedLots,
      maxOpenPositions,
      closeAtR,
      stopLossX,
      maxDailyLossPct,
      allowReal: mode === "live" && input.allowReal === true,
    },
    select: { id: true },
  });

  return { ok: true, id: created.id };
}

export async function deleteLiveDeployment(
  userId: string,
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  const deployment = await prisma.deployment.findFirst({
    where: { id, userId },
    select: { status: true },
  });
  if (!deployment) return { ok: false, error: "El despliegue no existe." };
  if (deployment.status === "running") {
    return { ok: false, error: "Detén el despliegue antes de borrarlo." };
  }
  // Apaga el temporizador y espera al ciclo en curso para no borrar a medias.
  stopTimer(id);
  await waitForIdle(id);
  await prisma.deployment.delete({ where: { id } });
  return { ok: true };
}
