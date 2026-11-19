import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PLANS, planById, quotaLabel } from "@/lib/billing/plans";
import { verifyStripeSignature } from "@/lib/billing/stripe";
import { CHANGELOG } from "@/lib/trust/changelog";

describe("billing", () => {
  it("define los cuatro planes y límites crecientes", () => {
    expect(PLANS.map((plan) => plan.id)).toEqual([
      "free",
      "pro",
      "team",
      "ultimate",
    ]);
    expect(planById("free").priceMonthly).toBe(0);
    expect(planById("pro").limits.strategies).toBeGreaterThan(
      planById("free").limits.strategies,
    );
    expect(planById("team").limits.deployments).toBeGreaterThan(
      planById("pro").limits.deployments,
    );
    expect(planById("pro").priceMonthly).toBeGreaterThan(0);
    expect(planById("ultimate").priceMonthly).toBe(30);
    expect(planById("ultimate").unlimited).toBe(true);
  });

  it("etiqueta las cuotas de forma legible", () => {
    expect(quotaLabel("strategies")).toContain("estrategias");
    expect(quotaLabel("backtestsPerMonth")).toContain("backtests");
  });

  it("verifica la firma HMAC de Stripe y rechaza firmas antiguas", () => {
    const payload = JSON.stringify({ type: "checkout.session.completed" });
    const secret = "whsec_test";
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret)
      .update(`${timestamp}.${payload}`)
      .digest("hex");

    expect(
      verifyStripeSignature(payload, `t=${timestamp},v1=${signature}`, secret),
    ).toBe(true);
    expect(
      verifyStripeSignature(payload, `t=${timestamp},v1=deadbeef`, secret),
    ).toBe(false);
    expect(
      verifyStripeSignature(payload, `t=${timestamp - 10_000},v1=${signature}`, secret),
    ).toBe(false);
  });

  it("mantiene un changelog con entradas recientes", () => {
    expect(CHANGELOG.length).toBeGreaterThanOrEqual(3);
    for (const entry of CHANGELOG) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.changes.length).toBeGreaterThan(0);
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
