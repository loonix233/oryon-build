import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureBillingSchema } from "@/lib/billing/schema";
import {
  betaMode,
  quotaLabel,
  type Plan,
  type PlanId,
  type PlanLimits,
} from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";

const WINDOW_DAYS = 30;
const WINDOW_MS = WINDOW_DAYS * 86_400_000;

export interface UsageTotals {
  strategies: number;
  deployments: number;
  backtests: number;
  portfolio: number;
  aiCalls: number;
}

export interface UsageSummary {
  planId: PlanId;
  plan: Plan;
  status: string;
  usage: UsageTotals;
  limits: PlanLimits;
  windowDays: number;
  /** En beta no se bloquea por plan: no hay forma de ampliarlo. */
  beta: boolean;
  /** Plan sin topes (Ultimate): las cuotas no bloquean. */
  unlimited: boolean;
}

export interface QuotaCheck {
  allowed: boolean;
  planId: PlanId;
  plan: Plan;
  key: keyof PlanLimits;
  limit: number;
  used: number;
  beta: boolean;
  message: string;
}

/**
 * ¿Cabe una unidad más? En beta no se bloquea: Stripe está desactivado y no
 * habría forma de ampliar el plan, así que el tope solo dejaría al usuario sin
 * salida. La cola de cálculos y el rate limit siguen protegiendo el servidor.
 */
export function allowsQuota(input: {
  beta: boolean;
  unlimited?: boolean;
  used: number;
  extra: number;
  limit: number;
}): boolean {
  if (input.beta || input.unlimited) return true;
  return input.used + Math.max(0, input.extra) <= input.limit;
}

function valueFor(key: keyof PlanLimits, usage: UsageTotals): number {
  switch (key) {
    case "strategies":
      return usage.strategies;
    case "deployments":
      return usage.deployments;
    case "backtestsPerMonth":
      return usage.backtests;
    case "portfolioPerMonth":
      return usage.portfolio;
    case "aiCallsPerMonth":
      return usage.aiCalls;
  }
}

export async function getUsageSummary(userId: string): Promise<UsageSummary> {
  await ensureBillingSchema();
  const effective = await getEffectivePlan(userId);
  const since = new Date(Date.now() - WINDOW_MS);

  const [
    strategies,
    deployments,
    backtests,
    portfolio,
    aiCalls,
  ] = await Promise.all([
    prisma.strategy.count({ where: { userId } }),
    prisma.deployment.count({ where: { userId } }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "backtest", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "portfolio", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId, kind: "ai", createdAt: { gte: since } },
      _sum: { amount: true },
    }),
  ]);

  return {
    planId: effective.planId,
    plan: effective.plan,
    status: effective.status,
    usage: {
      strategies,
      deployments,
      backtests: backtests._sum.amount ?? 0,
      portfolio: portfolio._sum.amount ?? 0,
      aiCalls: aiCalls._sum.amount ?? 0,
    },
    limits: effective.plan.limits,
    windowDays: WINDOW_DAYS,
    beta: betaMode(),
    unlimited: Boolean(effective.plan.unlimited),
  };
}

export async function checkQuota(
  userId: string,
  key: keyof PlanLimits,
  extra = 0,
): Promise<QuotaCheck> {
  const summary = await getUsageSummary(userId);
  const limit = summary.limits[key];
  const used = valueFor(key, summary.usage);
  const beta = betaMode();
  const allowed = allowsQuota({
    beta,
    unlimited: summary.unlimited,
    used,
    extra: Math.max(0, extra),
    limit,
  });

  return {
    allowed,
    planId: summary.planId,
    plan: summary.plan,
    key,
    limit,
    used,
    beta,
    message: allowed
      ? ""
      : `Has alcanzado el límite de ${quotaLabel(key)} del plan ${summary.plan.name} (${used}/${limit}). Mejora el plan para seguir.`,
  };
}

export function quotaResponse(check: QuotaCheck): Response {
  return Response.json(
    {
      ok: false,
      error: check.message,
      upgrade: true,
      plan: check.planId,
      quota: {
        key: check.key,
        used: check.used,
        limit: check.limit,
      },
    },
    { status: 402 },
  );
}

export async function recordUsage(
  userId: string,
  kind: "backtest" | "portfolio" | "ai" | "other",
  amount = 1,
  metadata?: Record<string, unknown>,
): Promise<void> {
  if (amount <= 0) return;
  try {
    await ensureBillingSchema();
    await prisma.usageEvent.create({
      data: {
        userId,
        kind,
        amount: Math.max(1, Math.trunc(amount)),
        metadata: metadata
          ? (metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch {
    // El consumo no puede romper la operación principal.
  }
}

/**
 * Límite diario de la app de escritorio.
 *
 * La app no tiene licencias todavía y corre contra una SQLite local, así que
 * el límite se aplica en sus propias rutas. Es un límite de uso razonable, no
 * un DRM: alguien con acceso al PC y a la base podría borrarlo.
 */
export type DesktopDailyKind = "backtest" | "ai";

export interface DailyQuotaCheck {
  limited: boolean;
  kind: DesktopDailyKind;
  limit: number;
  used: number;
  message: string;
}

const DEFAULT_DAILY_LIMITS: Record<DesktopDailyKind, number> = {
  // 0 = sin tope. La app ya está limitada por el plan (y en beta no hay plan
  // que ampliar) y por la cola de cálculos; un tope de 1 al día impedía
  // repetir un backtest hasta el día siguiente.
  backtest: 0,
  ai: 0,
};

/** Límite configurable: 0 o negativo significa sin límite. */
export function desktopDailyLimit(kind: DesktopDailyKind): number {
  const raw =
    kind === "backtest"
      ? process.env.ORYON_DESKTOP_DAILY_BACKTESTS
      : process.env.ORYON_DESKTOP_DAILY_AI;
  if (!raw || !raw.trim()) return DEFAULT_DAILY_LIMITS[kind];
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.floor(parsed)
    : DEFAULT_DAILY_LIMITS[kind];
}

export async function checkDesktopDailyQuota(
  userId: string,
  kind: DesktopDailyKind,
): Promise<DailyQuotaCheck> {
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    return { limited: false, kind, limit: 0, used: 0, message: "" };
  }

  const limit = desktopDailyLimit(kind);
  if (limit <= 0) {
    return { limited: false, kind, limit: 0, used: 0, message: "" };
  }

  await ensureBillingSchema();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const result = await prisma.usageEvent.aggregate({
    where: { userId, kind, createdAt: { gte: start } },
    _sum: { amount: true },
  });
  const used = result._sum.amount ?? 0;

  if (used < limit) {
    return { limited: false, kind, limit, used, message: "" };
  }

  return {
    limited: true,
    kind,
    limit,
    used,
    message:
      kind === "backtest"
        ? `Límite diario de la app alcanzado: ${limit} backtest${limit === 1 ? "" : "s"} al día. Se renueva mañana.`
        : `Límite diario de la app alcanzado: ${limit} llamada${limit === 1 ? "" : "s"} de IA al día. Se renueva mañana.`,
  };
}

export function dailyQuotaResponse(check: DailyQuotaCheck): Response {
  return Response.json(
    {
      ok: false,
      error: check.message,
      code: "desktop_daily_limit",
      quota: {
        kind: check.kind,
        used: check.used,
        limit: check.limit,
      },
    },
    { status: 429 },
  );
}
