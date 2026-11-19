import { describe, expect, it } from "vitest";
import { allowsQuota } from "@/lib/billing/quota";

describe("cuotas de plan", () => {
  it("respeta el límite del plan en producción", () => {
    expect(allowsQuota({ beta: false, used: 29, extra: 1, limit: 30 })).toBe(true);
    expect(allowsQuota({ beta: false, used: 30, extra: 1, limit: 30 })).toBe(false);
  });

  it("en beta no bloquea: no hay plan que ampliar", () => {
    expect(allowsQuota({ beta: true, used: 999, extra: 1, limit: 30 })).toBe(true);
  });

  it("un plan ilimitado no bloquea aunque el tope sea 0", () => {
    expect(
      allowsQuota({
        beta: false,
        unlimited: true,
        used: 10_000,
        extra: 1,
        limit: 0,
      }),
    ).toBe(true);
  });

  it("no cuenta un extra negativo como crédito", () => {
    expect(allowsQuota({ beta: false, used: 30, extra: -5, limit: 30 })).toBe(true);
    expect(allowsQuota({ beta: false, used: 31, extra: -5, limit: 30 })).toBe(false);
  });
});
