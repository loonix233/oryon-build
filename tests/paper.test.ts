import { describe, expect, it } from "vitest";
import {
  resolvePaperPlan,
  type PaperPlan,
} from "@/lib/ai/paper";
import type { ChartCandle } from "@/lib/backtest/types";

const HOUR = 60 * 60 * 1000;
const T0 = Date.UTC(2026, 0, 5, 9);

/** Construye velas consecutivas a partir de la hora de la última vela usada. */
function bars(
  rows: Array<{ open: number; high: number; low: number; close: number }>,
): ChartCandle[] {
  return rows.map((row, index) => ({
    time: T0 + (index + 1) * HOUR,
    ...row,
  }));
}

function plan(overrides: Partial<PaperPlan> = {}): PaperPlan {
  return {
    action: "long",
    entry: 99,
    stop: 97,
    target: 103,
    lastClose: 100,
    lastBarTime: T0,
    ...overrides,
  };
}

describe("resolvePaperPlan", () => {
  it("entra en un largo por vuelta y cierra en el objetivo", () => {
    const resolution = resolvePaperPlan(
      plan(),
      bars([
        { open: 100, high: 100.5, low: 98.5, close: 99.2 },
        { open: 99.2, high: 103.4, low: 99, close: 103.1 },
      ]),
    );

    expect(resolution.status).toBe("hit_target");
    expect(resolution.enteredAt).toBe(T0 + HOUR);
    expect(resolution.exitPrice).toBe(103);
    expect(resolution.exitPct).toBeCloseTo(((103 - 99) / 99) * 100, 10);
    expect(resolution.resolvedAt).toBe(T0 + 2 * HOUR);
  });

  it("entra en un largo por ruptura y cierra en el stop", () => {
    const resolution = resolvePaperPlan(
      plan({ entry: 101, stop: 99, target: 105 }),
      bars([
        { open: 100, high: 100.8, low: 99.5, close: 100.4 },
        { open: 100.4, high: 101.6, low: 100.2, close: 101.3 },
        { open: 101.3, high: 101.4, low: 98.6, close: 98.9 },
      ]),
    );

    expect(resolution.status).toBe("hit_stop");
    expect(resolution.enteredAt).toBe(T0 + 2 * HOUR);
    expect(resolution.exitPrice).toBe(99);
    expect(resolution.exitPct).toBeCloseTo(((99 - 101) / 101) * 100, 10);
  });

  it("entra en un corto por vuelta y cierra en el objetivo", () => {
    const resolution = resolvePaperPlan(
      plan({ action: "short", entry: 101, stop: 103, target: 97 }),
      bars([
        { open: 100, high: 101.5, low: 100.2, close: 101.1 },
        { open: 101.1, high: 101.3, low: 96.8, close: 97.2 },
      ]),
    );

    expect(resolution.status).toBe("hit_target");
    expect(resolution.exitPrice).toBe(97);
    expect(resolution.exitPct).toBeCloseTo(((101 - 97) / 101) * 100, 10);
  });

  it("da prioridad al stop si una misma vela toca stop y objetivo", () => {
    const resolution = resolvePaperPlan(
      plan(),
      bars([{ open: 100, high: 104, low: 96, close: 100 }]),
    );

    expect(resolution.status).toBe("hit_stop");
    expect(resolution.exitPrice).toBe(97);
  });

  it("caduca si la entrada no se toca dentro del margen", () => {
    const resolution = resolvePaperPlan(
      plan({ entry: 101, stop: 99, target: 105 }),
      bars([
        { open: 100, high: 100.5, low: 99.8, close: 100.2 },
        { open: 100.2, high: 100.6, low: 100, close: 100.4 },
        { open: 100.4, high: 100.7, low: 100.1, close: 100.5 },
      ]),
      { entryTtlBars: 2 },
    );

    expect(resolution.status).toBe("expired");
    expect(resolution.enteredAt).toBeNull();
    expect(resolution.exitPrice).toBeNull();
    expect(resolution.resolvedAt).toBe(T0 + 3 * HOUR);
  });

  it("caduca una operación abierta al agotar su margen y sale al cierre", () => {
    const resolution = resolvePaperPlan(
      plan({ stop: 90, target: 120 }),
      bars([
        { open: 100, high: 100.4, low: 98.6, close: 99.2 },
        { open: 99.2, high: 100.1, low: 99, close: 99.8 },
        { open: 99.8, high: 100.2, low: 99.4, close: 100.1 },
      ]),
      { tradeTtlBars: 2 },
    );

    expect(resolution.status).toBe("expired");
    expect(resolution.enteredAt).toBe(T0 + HOUR);
    expect(resolution.exitPrice).toBe(100.1);
    expect(resolution.exitPct).toBeCloseTo(((100.1 - 99) / 99) * 100, 10);
    expect(resolution.resolvedAt).toBe(T0 + 3 * HOUR);
  });

  it("deja la propuesta abierta mientras no haya velas posteriores", () => {
    expect(resolvePaperPlan(plan(), []).status).toBe("open");
    expect(
      resolvePaperPlan(plan(), [
        { time: T0, open: 100, high: 101, low: 99, close: 100 },
      ]).status,
    ).toBe("open");
  });
});
