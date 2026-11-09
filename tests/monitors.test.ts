import { describe, expect, it } from "vitest";
import { classifyRegime } from "@/lib/monitors/regime";
import { nextRunAt } from "@/lib/monitors/runner";
import { generateCandles } from "@/lib/market/synthetic";

describe("monitor programado", () => {
  it("calcula la próxima ejecución diaria en UTC", () => {
    const now = new Date("2026-11-09T08:00:00.000Z");
    expect(
      nextRunAt({ frequency: "daily", hourUtc: 9, weekday: 1 }, now).toISOString(),
    ).toBe("2026-11-09T09:00:00.000Z");
    expect(
      nextRunAt({ frequency: "daily", hourUtc: 7, weekday: 1 }, now).toISOString(),
    ).toBe("2026-11-10T07:00:00.000Z");
  });

  it("calcula la próxima ejecución semanal", () => {
    const thursday = new Date("2026-11-12T10:00:00.000Z");
    expect(
      nextRunAt({ frequency: "weekly", hourUtc: 7, weekday: 1 }, thursday).toISOString(),
    ).toBe("2026-11-16T07:00:00.000Z");
  });

  it("detecta tendencia alcista y bajista en series sintéticas", () => {
    const up = generateCandles({
      symbol: "UP",
      market: "crypto",
      timeframe: "1d",
      bars: 300,
      drift: 0.004,
      volatility: 0.001,
    });
    const down = generateCandles({
      symbol: "DOWN",
      market: "crypto",
      timeframe: "1d",
      bars: 300,
      drift: -0.004,
      volatility: 0.001,
    });

    expect(classifyRegime(up).trend).toBe("alcista");
    expect(classifyRegime(down).trend).toBe("bajista");
    expect(classifyRegime(up).key).toContain(":");
  });
});
