import { describe, expect, it } from "vitest";
import {
  adverseSlippagePct,
  summarizeExecutions,
  tradingSession,
} from "@/lib/execution/quality";
import { buildComparison } from "@/lib/execution/report";

describe("execution quality", () => {
  it("calcula slippage adverso según la acción y el lado", () => {
    expect(adverseSlippagePct("open", "long", 100, 100.1)).toBeCloseTo(0.1);
    expect(adverseSlippagePct("open", "short", 100, 99.9)).toBeCloseTo(0.1);
    expect(adverseSlippagePct("close", "long", 100, 99.9)).toBeCloseTo(0.1);
    expect(adverseSlippagePct("close", "short", 100, 100.1)).toBeCloseTo(0.1);

    expect(adverseSlippagePct("open", "long", 100, 99.9)).toBeCloseTo(-0.1);
    expect(adverseSlippagePct("open", "short", 100, 100.1)).toBeCloseTo(-0.1);
  });

  it("asigna sesiones por hora UTC y mercado", () => {
    expect(tradingSession(new Date("2023-01-03T02:00:00Z"))).toBe("asia");
    expect(tradingSession(new Date("2023-01-03T10:00:00Z"))).toBe("londres");
    expect(tradingSession(new Date("2023-01-03T14:00:00Z"))).toBe(
      "solapamiento",
    );
    expect(tradingSession(new Date("2023-01-03T17:00:00Z"))).toBe("nueva york");
    expect(tradingSession(new Date("2023-01-03T22:00:00Z"))).toBe("asia");
    expect(tradingSession(new Date("2023-01-07T10:00:00Z"))).toBe("fuera");
    expect(tradingSession(new Date("2023-01-08T22:00:00Z"))).toBe("asia");
    expect(tradingSession(new Date("2023-01-06T22:00:00Z"))).toBe("fuera");
    expect(tradingSession(new Date("2023-01-03T02:00:00Z"), "crypto")).toBe(
      "24/7",
    );
  });

  it("resume fill rate, latencia y sesiones", () => {
    const summary = summarizeExecutions([
      {
        ok: true,
        action: "open",
        session: "londres",
        slippagePct: 0.1,
        spreadPct: 0.02,
        latencyMs: 100,
      },
      {
        ok: true,
        action: "close",
        session: "londres",
        slippagePct: 0.2,
        spreadPct: 0.04,
        latencyMs: 200,
      },
      {
        ok: false,
        action: "open",
        session: "asia",
        slippagePct: 0,
        spreadPct: 0.03,
        latencyMs: 300,
      },
      {
        ok: true,
        action: "open",
        session: "asia",
        slippagePct: 0,
        spreadPct: 0.01,
        latencyMs: 400,
      },
    ]);

    expect(summary.attempts).toBe(4);
    expect(summary.fills).toBe(3);
    expect(summary.rejects).toBe(1);
    expect(summary.fillRatePct).toBeCloseTo(75);
    expect(summary.avgSlippagePct).toBeCloseTo(0.1);
    expect(summary.medianLatencyMs).toBe(200);
    expect(summary.p95LatencyMs).toBe(400);
    expect(summary.bySession).toHaveLength(2);
    expect(
      summary.bySession.find((session) => session.session === "londres")?.fills,
    ).toBe(2);
  });

  it("normaliza y compara la curva real con la simulada", () => {
    const comparison = buildComparison({
      real: [
        { time: 0, equity: 10_000 },
        { time: 1_000, equity: 11_000 },
        { time: 2_000, equity: 10_500 },
      ],
      simulated: [
        { time: 0, equity: 10_000 },
        { time: 1_000, equity: 10_800 },
        { time: 2_000, equity: 10_600 },
      ],
      source: "test",
      provider: "test",
    });

    expect(comparison).not.toBeNull();
    expect(comparison?.real[0].equity).toBeCloseTo(100);
    expect(comparison?.simulated[0].equity).toBeCloseTo(100);
    expect(comparison?.realReturnPct).toBeCloseTo(5);
    expect(comparison?.simulatedReturnPct).toBeCloseTo(6);
    expect(comparison?.finalGapPct).toBeCloseTo(-1);
    expect(comparison?.warning).toBeNull();
  });

  it("avisa cuando la curva real se separa de la simulación", () => {
    const comparison = buildComparison({
      real: [
        { time: 0, equity: 10_000 },
        { time: 1_000, equity: 12_000 },
      ],
      simulated: [
        { time: 0, equity: 10_000 },
        { time: 1_000, equity: 10_000 },
      ],
      source: "test",
      provider: "test",
    });

    expect(comparison?.maxGapPct).toBeGreaterThanOrEqual(15);
    expect(comparison?.warning).not.toBeNull();
  });
});
