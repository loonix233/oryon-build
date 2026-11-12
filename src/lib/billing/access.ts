import type { PlanFeature, PlanId } from "@/lib/billing/plans";
import { planById } from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";

/**
 * Permisos efectivos del plan de un usuario.
 *
 * La app de escritorio todavía no tiene licencias: mientras no exista ese
 * circuito, se comporta como Pro para no dejar la app a medias. La web sí
 * respeta el plan real de la suscripción.
 */
export interface PlanAccess {
  planId: PlanId;
  isPaid: boolean;
  features: Set<PlanFeature>;
  has(feature: PlanFeature): boolean;
}

function desktopUnlocked(): boolean {
  return process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
}

export async function getPlanAccess(userId: string): Promise<PlanAccess> {
  const effective = await getEffectivePlan(userId);
  const plan = desktopUnlocked() ? planById("pro") : effective.plan;
  const features = new Set<PlanFeature>(plan.entitlements);
  return {
    planId: plan.id,
    isPaid: plan.id !== "free",
    features,
    has: (feature) => features.has(feature),
  };
}
