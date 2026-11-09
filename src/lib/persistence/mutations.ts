import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { stopDeployment, stopTimer, waitForIdle } from "@/lib/live/runtime";
import { strategyPresets } from "@/lib/strategy/presets";
import { validateStrategy } from "@/lib/strategy/schema";

export type SaveStrategyResult =
  | {
      ok: true;
      strategyId: string;
      versionId: string;
      version: number;
      name: string;
    }
  | { ok: false; error: string; issues?: string[] };

export type SaveRunResult =
  | { ok: true; runId: string }
  | { ok: false; error: string };

function cleanMessage(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 500);
}

function cleanName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const name = value.trim().slice(0, 120);
  return name.length > 0 ? name : fallback;
}

/**
 * Guarda una estrategia: crea una nueva si no existe o una versión nueva si ya
 * existe. Nunca sobrescribe una versión anterior.
 */
export async function saveStrategy(
  userId: string,
  input: {
    strategyId?: string | null;
    definition: unknown;
    name?: string;
    message?: string;
  },
): Promise<SaveStrategyResult> {
  const validation = validateStrategy(input.definition);

  if (!validation.ok) {
    return {
      ok: false,
      error: "La estrategia no es válida.",
      issues: validation.errors,
    };
  }

  const name = cleanName(input.name, validation.strategy.name);
  const message = cleanMessage(input.message);
  const definition = { ...validation.strategy, name };
  const json = definition as unknown as Prisma.InputJsonValue;

  try {
    if (input.strategyId) {
      const strategyId = input.strategyId;
      const strategy = await prisma.strategy.findFirst({
        where: { id: strategyId, userId },
        select: { id: true },
      });

      if (!strategy) {
        return { ok: false, error: "La estrategia ya no existe." };
      }

      const saved = await prisma.$transaction(async (tx) => {
        const last = await tx.strategyVersion.aggregate({
          where: { strategyId },
          _max: { version: true },
        });
        const version = (last._max.version ?? 0) + 1;

        const created = await tx.strategyVersion.create({
          data: {
            strategyId,
            version,
            definition: json,
            message,
            createdBy: "user",
          },
          select: { id: true },
        });

        await tx.strategy.update({
          where: { id: strategyId },
          data: {
            name,
            description: definition.description,
            updatedAt: new Date(),
          },
        });

        return { versionId: created.id, version };
      });

      return { ok: true, strategyId, name, ...saved };
    }

    const created = await prisma.strategy.create({
      data: {
        userId,
        name,
        description: definition.description,
        versions: {
          create: {
            version: 1,
            definition: json,
            message,
            createdBy: "user",
          },
        },
      },
      include: { versions: { select: { id: true, version: true } } },
    });

    return {
      ok: true,
      strategyId: created.id,
      versionId: created.versions[0].id,
      version: created.versions[0].version,
      name,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "error desconocido";
    return { ok: false, error: `No se pudo guardar: ${reason}` };
  }
}

/** Registra una ejecución de backtest sobre una versión guardada. */
export async function saveRun(
  userId: string,
  input: {
    versionId: string;
    metrics: unknown;
    equityCurve?: unknown;
    dataSource: string;
    provider: string;
    symbol: string;
    timeframe: string;
    bars: number;
    datasetId?: string | null;
  },
): Promise<SaveRunResult> {
  const version = await prisma.strategyVersion.findFirst({
    where: { id: input.versionId, strategy: { userId } },
    select: { id: true },
  });

  if (!version) {
    return { ok: false, error: "La versión ya no existe." };
  }

  let datasetId: string | null = null;
  if (typeof input.datasetId === "string" && input.datasetId) {
    const dataset = await prisma.dataset.findUnique({
      where: { id: input.datasetId },
      select: { id: true },
    });
    datasetId = dataset?.id ?? null;
  }

  const metrics = input.metrics as Partial<{
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
  }>;

  const number = (value: unknown): number =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;

  const equityCurve = Array.isArray(input.equityCurve)
    ? (input.equityCurve.slice(0, 2_000) as unknown as Prisma.InputJsonValue)
    : undefined;

  try {
    const run = await prisma.backtestRun.create({
      data: {
        versionId: version.id,
        status: "completed",
        metrics: input.metrics as unknown as Prisma.InputJsonValue,
        equityCurve,
        dataSource: input.dataSource === "real" ? "real" : "synthetic",
        provider: input.provider.slice(0, 80),
        symbol: input.symbol.slice(0, 32),
        timeframe: input.timeframe.slice(0, 8),
        bars: Math.max(0, Math.trunc(input.bars)),
        datasetId,
        netProfitPct: number(metrics.netProfitPct),
        maxDrawdownPct: number(metrics.maxDrawdownPct),
        totalTrades: Math.trunc(number(metrics.totalTrades)),
        winRatePct: number(metrics.winRatePct),
        startedAt: new Date(),
        finishedAt: new Date(),
      },
      select: { id: true },
    });

    return { ok: true, runId: run.id };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "error desconocido";
    return { ok: false, error: `No se pudo registrar la ejecución: ${reason}` };
  }
}

export async function deleteStrategy(
  userId: string,
  strategyId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (typeof strategyId !== "string") return { ok: false };

  // El borrado arrastra los despliegues en cascada: si alguno está en marcha,
  // dejaría una posición del bróker sin supervisión, así que se corta aquí.
  const deployments = await prisma.deployment.findMany({
    where: { version: { strategy: { id: strategyId, userId } } },
    select: { id: true, status: true },
  });
  if (deployments.some((deployment) => deployment.status === "running")) {
    return {
      ok: false,
      error:
        "La estrategia tiene despliegues en marcha. Detén sus despliegues en «Operar» antes de eliminarla.",
    };
  }

  // Apaga los temporizadores y espera a los ciclos en vuelo para que no
  // escriban sobre registros que van a desaparecer.
  for (const deployment of deployments) {
    stopTimer(deployment.id);
  }
  for (const deployment of deployments) {
    await waitForIdle(deployment.id);
  }

  const deleted = await prisma.strategy.deleteMany({
    where: { id: strategyId, userId },
  });

  if (deleted.count === 0) {
    return { ok: false, error: "La estrategia no existe." };
  }

  return { ok: true };
}

/**
 * Borra todas las estrategias del usuario. Primero detiene y cierra los
 * despliegues en marcha para no dejar posiciones abiertas sin supervisión.
 */
export async function deleteAllStrategies(userId: string): Promise<{
  ok: boolean;
  deleted: number;
  errors: string[];
}> {
  const strategies = await prisma.strategy.findMany({
    where: { userId },
    select: { id: true },
  });

  let deleted = 0;
  const errors: string[] = [];

  for (const strategy of strategies) {
    const deployments = await prisma.deployment.findMany({
      where: {
        version: { strategy: { id: strategy.id, userId } },
      },
      select: { id: true, status: true },
    });

    for (const deployment of deployments) {
      if (deployment.status !== "running") continue;
      try {
        await stopDeployment(deployment.id, {
          closePosition: true,
          reason: "borrado de estrategia",
        });
      } catch (error) {
        errors.push(
          error instanceof Error
            ? error.message
            : "No se pudo detener un despliegue.",
        );
      }
    }

    const result = await deleteStrategy(userId, strategy.id);
    if (result.ok) {
      deleted += 1;
    } else {
      errors.push(result.error ?? "No se pudo eliminar una estrategia.");
    }
  }

  return { ok: errors.length === 0, deleted, errors };
}

/**
 * Carga los presets del código en la base de datos. Idempotente: no duplica
 * los que ya existen con el mismo nombre.
 */
export async function seedPresets(
  userId: string,
  maxCreates = Number.MAX_SAFE_INTEGER,
): Promise<{
  ok: boolean;
  created: number;
}> {
  const existing = await prisma.strategy.findMany({
    where: { userId },
    select: { name: true },
  });
  const names = new Set(existing.map((strategy) => strategy.name));

  let created = 0;

  for (const preset of strategyPresets) {
    if (created >= maxCreates) break;
    if (names.has(preset.name)) continue;

    await prisma.strategy.create({
      data: {
        userId,
        name: preset.name,
        description: preset.description,
        versions: {
          create: {
            version: 1,
            definition: preset as unknown as Prisma.InputJsonValue,
            message: "Importada de los ejemplos incluidos.",
            createdBy: "preset",
          },
        },
      },
    });

    created += 1;
  }

  return { ok: true, created };
}
