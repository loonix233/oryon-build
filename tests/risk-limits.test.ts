import { describe, expect, it } from "vitest";
import {
  clampDailyLossPct,
  clampRiskPct,
  MAX_DAILY_LOSS_PCT,
  MAX_RISK_PCT,
} from "@/lib/risk/limits";

describe("límites de riesgo del servidor", () => {
  it("no permite superar el 5% por operación", () => {
    expect(clampRiskPct(100)).toBe(MAX_RISK_PCT);
    expect(clampRiskPct(5)).toBe(5);
    expect(clampRiskPct(0.001)).toBe(0.01);
  });

  it("no permite superar el 20% de pérdida diaria", () => {
    expect(clampDailyLossPct(100)).toBe(MAX_DAILY_LOSS_PCT);
    expect(clampDailyLossPct(-1)).toBe(0);
    expect(clampDailyLossPct(7.5)).toBe(7.5);
  });
});
