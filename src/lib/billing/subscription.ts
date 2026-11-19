import { cache } from "react";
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
  cancelAtPeriodEnd: boolean;
  /** true si el plan viene de una plaza de Equipo, no de una suscripción propia. */
  managedByTeam: boolean;
}

const ACTIVE_STATUSES = new Set(["active", "trialing"]);

async function loadEffectivePlan(userId: string): Promise<EffectivePlan> {
  await ensureBillingSchema();
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
  });

  if (!subscription || !ACTIVE_STATUSES.has(subscription.status)) {
    // ¿Es miembro de un equipo con el plan activo?
    // Orden explícito: si hubiera más de una plaza aceptada, el plan no puede
    // depender del orden en que SQLite/Postgres devuelva las filas.
    const membership = await prisma.teamMember.findFirst({
      where: {
        userId,
        acceptedAt: { not: null },
        owner: {
          subscription: {
            plan: "team",
            status: { in: ["active", "trialing"] },
          },
        },
      },
      orderBy: [{ acceptedAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });

    if (membership) {
      return {
        planId: "team",
        plan: planById("team"),
        status: "team-member",
        stripeCustomerId: "",
        stripeSubscriptionId: "",
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        managedByTeam: true,
      };
    }

    const plan = planById("free");
    return {
      planId: "free",
      plan,
      status: subscription?.status ?? "free",
      stripeCustomerId: subscription?.stripeCustomerId ?? "",
      stripeSubscriptionId: subscription?.stripeSubscriptionId ?? "",
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
      managedByTeam: false,
    };
  }

  const planId: PlanId =
    subscription.plan === "pro" ||
    subscription.plan === "team" ||
    subscription.plan === "ultimate"
      ? subscription.plan
      : "free";
  return {
    planId,
    plan: planById(planId),
    status: subscription.status,
    stripeCustomerId: subscription.stripeCustomerId,
    stripeSubscriptionId: subscription.stripeSubscriptionId,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    managedByTeam: false,
  };
}

/**
 * Memoizado por petición: varias rutas y componentes del mismo render piden el
 * plan y no deben repetir las consultas de suscripción y equipo.
 */
export const getEffectivePlan = cache(loadEffectivePlan);

/**
 * Deja constancia de la aceptación de términos y del acceso inmediato antes
 * de enviar al usuario a Stripe. No activa el plan: el webhook lo confirma.
 */
export async function recordCheckoutConsent(input: {
  userId: string;
  plan: PlanId;
  version: string;
}): Promise<void> {
  await ensureBillingSchema();
  const now = new Date();
  await prisma.subscription.upsert({
    where: { userId: input.userId },
    create: {
      userId: input.userId,
      plan: input.plan,
      status: "incomplete",
      termsAcceptedAt: now,
      termsVersion: input.version,
      withdrawalWaiverAt: now,
    },
    update: {
      termsAcceptedAt: now,
      termsVersion: input.version,
      withdrawalWaiverAt: now,
    },
  });
}

export async function upsertSubscription(input: {
  userId: string;
  plan: PlanId;
  status: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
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
      cancelAtPeriodEnd: input.cancelAtPeriodEnd ?? false,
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
      ...(input.cancelAtPeriodEnd !== undefined
        ? { cancelAtPeriodEnd: input.cancelAtPeriodEnd }
        : {}),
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
