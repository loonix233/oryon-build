import { prisma } from "@/lib/db";
import { ensureBillingSchema } from "@/lib/billing/schema";
import { planById, type Plan, type PlanId } from "@/lib/billing/plans";

export interface EffectivePlan {
  planId: PlanId;
  plan: Plan;
  status: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  currentPeriodEnd: Date | null;
}

const ACTIVE_STATUSES = new Set(["active", "trialing"]);

export async function getEffectivePlan(userId: string): Promise<EffectivePlan> {
  await ensureBillingSchema();
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
  });

  if (!subscription || !ACTIVE_STATUSES.has(subscription.status)) {
    const plan = planById("free");
    return {
      planId: "free",
      plan,
      status: subscription?.status ?? "free",
      stripeCustomerId: subscription?.stripeCustomerId ?? "",
      stripeSubscriptionId: subscription?.stripeSubscriptionId ?? "",
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    };
  }

  const planId: PlanId =
    subscription.plan === "pro" || subscription.plan === "team"
      ? subscription.plan
      : "free";
  return {
    planId,
    plan: planById(planId),
    status: subscription.status,
    stripeCustomerId: subscription.stripeCustomerId,
    stripeSubscriptionId: subscription.stripeSubscriptionId,
    currentPeriodEnd: subscription.currentPeriodEnd,
  };
}

export async function upsertSubscription(input: {
  userId: string;
  plan: PlanId;
  status: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodEnd?: Date | null;
}): Promise<void> {
  await ensureBillingSchema();
  await prisma.subscription.upsert({
    where: { userId: input.userId },
    create: {
      userId: input.userId,
      plan: input.plan,
      status: input.status,
      stripeCustomerId: input.stripeCustomerId ?? "",
      stripeSubscriptionId: input.stripeSubscriptionId ?? "",
      currentPeriodEnd: input.currentPeriodEnd ?? null,
    },
    update: {
      plan: input.plan,
      status: input.status,
      ...(input.stripeCustomerId !== undefined
        ? { stripeCustomerId: input.stripeCustomerId }
        : {}),
      ...(input.stripeSubscriptionId !== undefined
        ? { stripeSubscriptionId: input.stripeSubscriptionId }
        : {}),
      currentPeriodEnd: input.currentPeriodEnd ?? null,
    },
  });
}

export async function subscriptionByStripeId(stripeSubscriptionId: string) {
  await ensureBillingSchema();
  return prisma.subscription.findFirst({
    where: { stripeSubscriptionId },
    select: { userId: true, plan: true },
  });
}
