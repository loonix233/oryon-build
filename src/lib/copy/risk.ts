import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

/**
 * Riesgo agregado de una cesta de señales seguidas.
 *
 * La copia real la ejecuta MT5; aquí solo se estima la concentración y el
 * riesgo de ruina con el historial de snapshots. No es una predicción ni una
 * garantía: es una forma de ver si cinco señales son en realidad una apuesta.
 */

export interface CopyRiskSignalView {
  id: string;
  name: string;
  status: string;
  score: number;
  monthlyPct: number;
  drawdownPct: number;
  winPct: number;
  trades: number;
  realAccount: boolean;
}

export interface CopyRiskSettingsView {
  enabled: boolean;
  maxBasketLossPct: number;
  maxCorrelation: number;
  windowDays: number;
  autoPause: boolean;
}

export interface CopyRiskSummary {
  settings: CopyRiskSettingsView;
  follows: number;
  copied: number;
  exposurePct: number;
  signals: CopyRiskSignalView[];
  correlationAverage: number | null;
  correlationMax: number | null;
  correlationPairs: number;
  worstPair: { a: string; b: string; value: number } | null;
  basketLossPct: number | null;
  maxBasketDrawdownPct: number | null;
  riskOfRuinPct: number | null;
  paused: boolean;
  pausedUntil: string | null;
  reason: string;
  checkedAt: string | null;
  note: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dayKey(time: Date): string {
  return time.toISOString().slice(0, 10);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function correlation(left: number[], right: number[]): number | null {
  const size = Math.min(left.length, right.length);
  if (size < 4) return null;
  const xs = left.slice(0, size);
  const ys = right.slice(0, size);
  const meanX = mean(xs);
  const meanY = mean(ys);
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let index = 0; index < size; index += 1) {
    const dx = xs[index] - meanX;
    const dy = ys[index] - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  if (varianceX <= 0 || varianceY <= 0) return null;
  return covariance / Math.sqrt(varianceX * varianceY);
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function drawdownFromPeak(values: number[]): { current: number; max: number } {
  let peak = values[0] ?? 100;
  let max = 0;
  let current = 0;
  for (const value of values) {
    peak = Math.max(peak, value);
    const loss = peak > 0 ? ((peak - value) / peak) * 100 : 0;
    max = Math.max(max, loss);
    current = loss;
  }
  return { current, max };
}

function riskOfRuin(
  returns: number[],
  thresholdPct: number,
  seed: number,
): number | null {
  if (returns.length < 4 || thresholdPct <= 0) return null;
  const random = mulberry32(seed);
  const simulations = 600;
  const horizon = 30;
  let ruined = 0;

  for (let simulation = 0; simulation < simulations; simulation += 1) {
    let equity = 100;
    let peak = 100;
    let hit = false;
    for (let step = 0; step < horizon; step += 1) {
      const sample = returns[Math.floor(random() * returns.length)];
      equity *= 1 + sample;
      peak = Math.max(peak, equity);
      if (peak > 0 && ((peak - equity) / peak) * 100 >= thresholdPct) {
        hit = true;
        break;
      }
    }
    if (hit) ruined += 1;
  }

  return (ruined / simulations) * 100;
}

async function ensureSetting(userId: string) {
  await ensureTradingFeatureSchema();
  return prisma.copyRiskSetting.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function getCopyRiskSummary(
  userId: string,
): Promise<CopyRiskSummary> {
  const setting = await ensureSetting(userId);
  const settings: CopyRiskSettingsView = {
    enabled: setting.enabled,
    maxBasketLossPct: setting.maxBasketLossPct,
    maxCorrelation: setting.maxCorrelation,
    windowDays: setting.windowDays,
    autoPause: setting.autoPause,
  };

  const follows = await prisma.copyFollow.findMany({
    where: { userId },
    include: { signal: true },
    orderBy: { updatedAt: "desc" },
  });

  const signals: CopyRiskSignalView[] = follows.map((follow) => ({
    id: follow.signal.id,
    name: follow.signal.name,
    status: follow.status,
    score: follow.signal.score,
    monthlyPct: follow.signal.monthlyPct,
    drawdownPct: follow.signal.drawdownPct,
    winPct: follow.signal.winPct,
    trades: follow.signal.trades,
    realAccount: follow.signal.realAccount,
  }));

  const signalIds = follows.map((follow) => follow.signalId);
  if (signalIds.length === 0) {
    return {
      settings,
      follows: 0,
      copied: 0,
      exposurePct: 0,
      signals,
      correlationAverage: null,
      correlationMax: null,
      correlationPairs: 0,
      worstPair: null,
      basketLossPct: null,
      maxBasketDrawdownPct: null,
      riskOfRuinPct: null,
      paused: Boolean(setting.pausedUntil),
      pausedUntil: setting.pausedUntil?.toISOString() ?? null,
      reason: setting.lastReason,
      checkedAt: setting.lastCheckAt?.toISOString() ?? null,
      note: "Sigue alguna señal para calcular la cesta.",
    };
  }

  const since = new Date(Date.now() - Math.max(7, settings.windowDays) * 86_400_000);
  const snapshots = await prisma.copySignalSnapshot.findMany({
    where: { signalId: { in: signalIds }, capturedAt: { gte: since } },
    orderBy: { capturedAt: "asc" },
    select: {
      signalId: true,
      growthPct: true,
      capturedAt: true,
    },
  });

  const bySignal = new Map<string, Array<{ time: Date; growth: number }>>();
  for (const snapshot of snapshots) {
    const list = bySignal.get(snapshot.signalId) ?? [];
    list.push({ time: snapshot.capturedAt, growth: snapshot.growthPct });
    bySignal.set(snapshot.signalId, list);
  }

  const returnsBySignal = new Map<string, Map<string, number>>();
  for (const [signalId, list] of bySignal) {
    const returns = new Map<string, number>();
    for (let index = 1; index < list.length; index += 1) {
      const previous = 1 + list[index - 1].growth / 100;
      const current = 1 + list[index].growth / 100;
      if (previous > 0 && current > 0) {
        returns.set(dayKey(list[index].time), current / previous - 1);
      }
    }
    if (returns.size > 0) returnsBySignal.set(signalId, returns);
  }

  const ids = [...returnsBySignal.keys()];
  const pairs: Array<{ a: string; b: string; value: number }> = [];
  for (let left = 0; left < ids.length; left += 1) {
    for (let right = left + 1; right < ids.length; right += 1) {
      const a = returnsBySignal.get(ids[left])!;
      const b = returnsBySignal.get(ids[right])!;
      const days = [...a.keys()].filter((day) => b.has(day)).sort();
      const value = correlation(
        days.map((day) => a.get(day)!),
        days.map((day) => b.get(day)!),
      );
      if (value !== null) {
        pairs.push({ a: ids[left], b: ids[right], value });
      }
    }
  }

  const correlations = pairs.map((pair) => pair.value);
  const positive = pairs.filter((pair) => pair.value > 0);
  const worstPair = positive.sort((left, right) => right.value - left.value)[0] ?? null;
  const correlationAverage = correlations.length
    ? mean(correlations)
    : null;
  const correlationMax = worstPair?.value ?? (correlations.length ? Math.max(...correlations) : null);

  // Curva de cesta con peso igual. Cada señal se normaliza a 100 desde su
  // primer snapshot y se usa el último valor conocido en cada día.
  const allDays = [...new Set(snapshots.map((snapshot) => dayKey(snapshot.capturedAt)))].sort();
  const series = new Map<string, Map<string, number>>();
  for (const [signalId, list] of bySignal) {
    const first = list[0];
    if (!first) continue;
    const base = 1 + first.growth / 100;
    const values = new Map<string, number>();
    for (const item of list) {
      values.set(dayKey(item.time), base > 0 ? (1 + item.growth / 100) / base : 1);
    }
    series.set(signalId, values);
  }

  let basketLossPct: number | null = null;
  let maxBasketDrawdownPct: number | null = null;
  let riskOfRuinPct: number | null = null;
  const basketReturns: number[] = [];

  if (allDays.length >= 4 && series.size > 0) {
    const lastValues = new Map<string, number>();
    const curve: number[] = [];
    for (const day of allDays) {
      for (const [signalId, values] of series) {
        const value = values.get(day);
        if (value !== undefined) lastValues.set(signalId, value);
      }
      if (lastValues.size === 0) continue;
      curve.push(mean([...lastValues.values()]) * 100);
    }

    if (curve.length >= 4) {
      const dd = drawdownFromPeak(curve);
      basketLossPct = dd.current;
      maxBasketDrawdownPct = dd.max;
      for (let index = 1; index < curve.length; index += 1) {
        if (curve[index - 1] > 0) {
          basketReturns.push(curve[index] / curve[index - 1] - 1);
        }
      }
      riskOfRuinPct = riskOfRuin(
        basketReturns,
        settings.maxBasketLossPct,
        hashString(userId),
      );
    }
  }

  const note =
    allDays.length < 4
      ? "Hay pocos snapshots en la ventana. Actualiza el catálogo durante varios días para estimar la cesta."
      : "Estimación con peso igual y datos históricos. No descuenta correlación futura ni liquidez.";

  return {
    settings,
    follows: follows.length,
    copied: follows.filter((follow) => follow.status === "copied").length,
    exposurePct: follows.length > 0 ? 100 : 0,
    signals,
    correlationAverage,
    correlationMax,
    correlationPairs: pairs.length,
    worstPair,
    basketLossPct,
    maxBasketDrawdownPct,
    riskOfRuinPct,
    paused: Boolean(setting.pausedUntil),
    pausedUntil: setting.pausedUntil?.toISOString() ?? null,
    reason: setting.lastReason,
    checkedAt: setting.lastCheckAt?.toISOString() ?? null,
    note,
  };
}

export async function checkCopyRisk(userId: string): Promise<CopyRiskSummary> {
  const summary = await getCopyRiskSummary(userId);
  const setting = await ensureSetting(userId);
  const now = new Date();
  const breached =
    summary.settings.enabled &&
    summary.settings.autoPause &&
    summary.basketLossPct !== null &&
    summary.basketLossPct >= summary.settings.maxBasketLossPct;

  if (breached && !setting.pausedUntil) {
    const reason = `La cesta pierde ${summary.basketLossPct?.toFixed(1)}%, por encima del límite de ${summary.settings.maxBasketLossPct}%. Señales pausadas automáticamente.`;
    await prisma.$transaction([
      prisma.copyFollow.updateMany({
        where: { userId, status: { not: "paused" } },
        data: { status: "paused" },
      }),
      prisma.copyRiskSetting.update({
        where: { userId },
        data: {
          pausedUntil: new Date(now.getTime() + 86_400_000),
          lastCheckAt: now,
          lastBasketLossPct: summary.basketLossPct ?? 0,
          lastReason: reason,
        },
      }),
    ]);
    return { ...summary, paused: true, pausedUntil: new Date(now.getTime() + 86_400_000).toISOString(), reason, checkedAt: now.toISOString() };
  }

  await prisma.copyRiskSetting.update({
    where: { userId },
    data: {
      lastCheckAt: now,
      lastBasketLossPct: summary.basketLossPct ?? 0,
      ...(breached ? {} : { lastReason: "" }),
    },
  });

  return {
    ...summary,
    paused: Boolean(setting.pausedUntil),
    pausedUntil: setting.pausedUntil?.toISOString() ?? null,
    reason: breached ? summary.reason : "",
    checkedAt: now.toISOString(),
  };
}

/** Reanuda manualmente la cesta. Las señales vuelven a «en seguimiento»,
 * no a «copiadas»: el usuario decide si quiere reactivar la copia real. */
export async function resumeCopyRisk(userId: string): Promise<CopyRiskSummary> {
  await ensureSetting(userId);
  await prisma.$transaction([
    prisma.copyFollow.updateMany({
      where: { userId, status: "paused" },
      data: { status: "watching" },
    }),
    prisma.copyRiskSetting.update({
      where: { userId },
      data: { pausedUntil: null, lastReason: "" },
    }),
  ]);
  return getCopyRiskSummary(userId);
}

export async function updateCopyRiskSettings(
  userId: string,
  input: Partial<CopyRiskSettingsView>,
): Promise<CopyRiskSettingsView> {
  await ensureSetting(userId);
  const data: Prisma.CopyRiskSettingUpdateInput = {};
  if (input.enabled !== undefined) data.enabled = input.enabled;
  if (input.autoPause !== undefined) data.autoPause = input.autoPause;
  if (input.maxBasketLossPct !== undefined) {
    data.maxBasketLossPct = clamp(Number(input.maxBasketLossPct), 0.5, 100);
  }
  if (input.maxCorrelation !== undefined) {
    data.maxCorrelation = clamp(Number(input.maxCorrelation), 0, 1);
  }
  if (input.windowDays !== undefined) {
    data.windowDays = clamp(Math.trunc(Number(input.windowDays)), 7, 365);
  }
  const row = await prisma.copyRiskSetting.update({
    where: { userId },
    data,
  });
  return {
    enabled: row.enabled,
    maxBasketLossPct: row.maxBasketLossPct,
    maxCorrelation: row.maxCorrelation,
    windowDays: row.windowDays,
    autoPause: row.autoPause,
  };
}
