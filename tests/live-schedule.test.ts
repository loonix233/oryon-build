import { describe, expect, it } from "vitest";
import { deploymentTiming } from "@/lib/live/schedule";

describe("contexto de un despliegue", () => {
  it("identifica cripto, su mercado y la próxima vela", () => {
    const timing = deploymentTiming({
      symbol: "BTCUSD",
      timeframe: "1h",
      now: new Date("2026-11-30T22:30:00Z"),
    });
    expect(timing.market).toBe("crypto");
    expect(timing.marketLabel).toBe("Cripto");
    expect(timing.dataSymbol).toBe("BTCUSDT");
    expect(timing.open).toBe(true);
    expect(timing.nextCandleAt).toBe("2026-11-30T23:00:00.000Z");
  });

  it("marca el fin de semana como mercado cerrado en divisas", () => {
    const timing = deploymentTiming({
      symbol: "EURUSD.a",
      timeframe: "15m",
      now: new Date("2026-11-28T12:10:00Z"),
    });
    expect(timing.market).toBe("forex");
    expect(timing.marketLabel).toBe("Divisas");
    expect(timing.open).toBe(false);
    expect(timing.nextCandleAt).toBe("2026-11-28T12:15:00.000Z");
  });

  it("refleja el filtro horario de la estrategia", () => {
    const timing = deploymentTiming({
      symbol: "XAUUSD",
      timeframe: "4h",
      now: new Date("2026-11-30T10:00:00Z"),
      strategy: {
        timeFilter: {
          enabled: true,
          days: [1, 2, 3, 4, 5],
          startHourUtc: 9,
          endHourUtc: 17,
          sessions: [],
        },
      },
    });
    expect(timing.marketLabel).toBe("Metales");
    expect(timing.filter).toMatchObject({
      startHourUtc: 9,
      endHourUtc: 17,
    });
  });
});
