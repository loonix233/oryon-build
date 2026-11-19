import { describe, expect, it } from "vitest";
import {
  PLANS,
  isPaidPlan,
  planById,
  priceAtCheckout,
} from "@/lib/billing/plans";

describe("plan Ultimate", () => {
  it("cuesta 30 EUR y no tiene topes", () => {
    const plan = planById("ultimate");
    expect(plan.id).toBe("ultimate");
    expect(plan.priceMonthly).toBe(30);
    expect(plan.currency).toBe("EUR");
    expect(plan.unlimited).toBe(true);
  });

  it("incluye todo lo que incluye Pro y Equipo", () => {
    const ultimate = new Set(planById("ultimate").entitlements);
    for (const other of ["pro", "team"]) {
      for (const feature of planById(other).entitlements) {
        expect(ultimate, `${other} → ${feature}`).toContain(feature);
      }
    }
  });

  it("se puede cobrar sin configurar un precio en Stripe", () => {
    expect(isPaidPlan("ultimate")).toBe(true);
    expect(priceAtCheckout("ultimate")).toBe(true);
    expect(PLANS.map((plan) => plan.id)).toEqual([
      "free",
      "pro",
      "team",
      "ultimate",
    ]);
  });
});
