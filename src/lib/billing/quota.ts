import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureBillingSchema } from "@/lib/billing/schema";
import {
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
}

export interface QuotaCheck {
  allowed: boolean;
  planId: PlanId;
  plan: Plan;
  key: keyof PlanLimits;
  limit: number;
  used: number;
  message: string;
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
  const allowed = used + Math.max(0, extra) <= limit;

  return {
    allowed,
    planId: summary.planId,
    plan: summary.plan,
    key,
    limit,
    used,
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
