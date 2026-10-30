import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Strategy } from "@/lib/strategy/schema";
import {
  normalizeTesterParams,
  type TesterParams,
  type TesterReport,
} from "@/lib/strategy/tester";

/**
 * Cola de pruebas del Strategy Tester.
 *
 * La web solo guarda el trabajo. El PC lo reclama cuando está libre, lo ejecuta
 * y devuelve el informe. Aquí viven las operaciones de base de datos para que
 * la API y el ejecutor local usen exactamente las mismas reglas.
 */

const STALE_MS = 25 * 60 * 1000;

export interface TesterJobView {
  id: string;
  definition: unknown;
  params: unknown;
}

export interface EnqueueResult {
  ok: boolean;
  jobId?: string;
  error?: string;
}

export async function enqueueTesterJob(input: {
  userId: string;
  versionId: string;
  definition: Strategy;
  params?: unknown;
  /** Crea una prueba nueva aunque ya haya una en curso. */
  force?: boolean;
}): Promise<EnqueueResult> {
  try {
    if (!input.force) {
      const existing = await prisma.testerJob.findFirst({
        where: {
          userId: input.userId,
          versionId: input.versionId,
          status: { in: ["queued", "running"] },
        },
        orderBy: { requestedAt: "desc" },
        select: { id: true },
      });
      if (existing) return { ok: true, jobId: existing.id };
    }

    // El EA usa el periodo de la estrategia; el tester debe usar el mismo.
    const params: TesterParams = {
      ...normalizeTesterParams(input.params, input.definition),
      timeframe: input.definition.timeframe,
    };

    const job = await prisma.testerJob.create({
      data: {
        userId: input.userId,
        versionId: input.versionId,
        definition: input.definition as unknown as Prisma.InputJsonValue,
        params: params as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    });

    return { ok: true, jobId: job.id };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `No se pudo encolar la prueba: ${error.message}`
          : "No se pudo encolar la prueba.",
    };
  }
}

/** Devuelve trabajos colgados a la cola; si no, un fallo los dejaría muertos. */
export async function requeueStaleTesterJobs(userId: string): Promise<void> {
  await prisma.testerJob.updateMany({
    where: {
      userId,
      status: "running",
      startedAt: { lt: new Date(Date.now() - STALE_MS) },
    },
    data: {
      status: "queued",
      startedAt: null,
      lastError: "La prueba anterior no terminó; se vuelve a intentar.",
    },
  });
}

/** Reclama el trabajo más antiguo y lo marca como en curso. */
export async function pullTesterJob(
  userId: string,
): Promise<TesterJobView | null> {
  await requeueStaleTesterJobs(userId);

  const job = await prisma.testerJob.findFirst({
    where: { userId, status: "queued" },
    orderBy: { requestedAt: "asc" },
    select: { id: true, definition: true, params: true },
  });
  if (!job) return null;

  await prisma.testerJob.update({
    where: { id: job.id },
    data: { status: "running", startedAt: new Date(), lastError: "" },
  });

  return job;
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function integer(value: unknown): number {
  return Math.max(0, Math.round(finite(value)));
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function isoDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** Campos de `TesterRun` a partir del informe ya parseado. */
export function testerRunData(
  report: TesterReport,
  reportHtml: string,
  model: string,
): Prisma.TesterRunUncheckedCreateWithoutJobInput {
  return {
    symbol: text(report.symbol, 40),
    timeframe: text(report.timeframe, 10),
    fromDate: isoDate(report.fromDate),
    toDate: isoDate(report.toDate),
    model: text(model, 40),
    currency: text(report.currency, 10),
    initialDeposit: finite(report.initialDeposit),
    netProfit: finite(report.netProfit),
    netProfitPct: finite(report.netProfitPct),
    grossProfit: finite(report.grossProfit),
    grossLoss: finite(report.grossLoss),
    profitFactor: finite(report.profitFactor),
    expectedPayoff: finite(report.expectedPayoff),
    recoveryFactor: finite(report.recoveryFactor),
    sharpeRatio: finite(report.sharpeRatio),
    maxDrawdown: finite(report.maxDrawdown),
    maxDrawdownPct: finite(report.maxDrawdownPct),
    totalTrades: integer(report.totalTrades),
    profitableTrades: integer(report.profitableTrades),
    winRatePct: finite(report.winRatePct),
    historyQuality: finite(report.historyQuality),
    bars: integer(report.bars),
    ticks: integer(report.ticks),
    reportHtml: reportHtml.slice(0, 2_000_000),
  };
}

export interface TesterResultInput {
  jobId: string;
  ok: boolean;
  error: string;
  report: TesterReport | null;
  reportHtml: string;
}

/** Guarda el resultado de una prueba y cierra el trabajo. */
export async function applyTesterResult(
  input: TesterResultInput,
  userId?: string,
): Promise<{ ok: boolean; error?: string }> {
  const job = await prisma.testerJob.findFirst({
    where: { id: input.jobId, ...(userId ? { userId } : {}) },
    select: { id: true, params: true },
  });
  if (!job) return { ok: false, error: "El trabajo ya no existe." };

  if (!input.ok || !input.report) {
    await prisma.testerJob.update({
      where: { id: job.id },
      data: {
        status: "error",
        finishedAt: new Date(),
        lastError: text(input.error, 1_500) || "La prueba falló sin detalle.",
      },
    });
    return { ok: true };
  }

  const params = job.params as { model?: unknown } | null;
  const data = testerRunData(
    input.report,
    input.reportHtml,
    text(params?.model, 40),
  );

  await prisma.$transaction([
    prisma.testerRun.upsert({
      where: { jobId: job.id },
      create: { jobId: job.id, ...data },
      update: data,
    }),
    prisma.testerJob.update({
      where: { id: job.id },
      data: { status: "done", finishedAt: new Date(), lastError: "" },
    }),
  ]);

  return { ok: true };
}
