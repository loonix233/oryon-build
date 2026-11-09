import { afterEach, describe, expect, it, vi } from "vitest";
import {
  billingConfigured,
  stripePriceId,
} from "@/lib/billing/plans";
import { LEGAL, LEGAL_VERSION } from "@/lib/legal/config";

describe("legal y checkout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mantiene una versión legal con fecha ISO", () => {
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(LEGAL.brand).toBe("Oryon");
    expect(LEGAL.email).toContain("@");
  });

  it("no activa Stripe sin clave y precios", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("STRIPE_PRICE_PRO_MONTHLY", "");
    vi.stubEnv("STRIPE_PRICE_TEAM_MONTHLY", "");
    expect(billingConfigured()).toBe(false);
    expect(stripePriceId("pro")).toBeNull();
  });

  it("lee el precio de Stripe desde el entorno", () => {
    vi.stubEnv("STRIPE_PRICE_PRO_MONTHLY", "price_test_pro");
    vi.stubEnv("STRIPE_PRICE_PRO_FOUNDER", "price_test_founder");
    expect(stripePriceId("pro")).toBe("price_test_pro");
    expect(stripePriceId("pro", true)).toBe("price_test_founder");
  });
});
