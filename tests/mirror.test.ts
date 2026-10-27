import { describe, expect, it } from "vitest";
import { copyVolume, planMirror, type SourceRow } from "@/lib/copy/mirror";

const SOURCE: SourceRow[] = [
  {
    ticket: "101",
    symbol: "EURUSD",
    side: "long",
    volume: 1,
    sl: 1.08,
    price: 1.09,
  },
  {
    ticket: "102",
    symbol: "XAUUSD",
    side: "short",
    volume: 0.5,
    sl: 0,
    price: 2400,
  },
];

describe("tamaño de la copia", () => {
  it("proporciona el lote al equity de cada cuenta", () => {
    expect(
      copyVolume({
        sourceVolume: 1,
        sourceEquity: 10_000,
        destEquity: 5_000,
        price: 1.09,
        sl: 0,
        contractSize: 100_000,
        riskPct: 1,
      }),
    ).toBe(0.5);

    expect(
      copyVolume({
        sourceVolume: 1,
        sourceEquity: 10_000,
        destEquity: 20_000,
        price: 1.09,
        sl: 0,
        contractSize: 100_000,
        riskPct: 1,
      }),
    ).toBe(2);
  });

  it("limita el riesgo cuando el origen trae stop", () => {
    // 100 pips de stop: 1 000 USD de riesgo por lote. Con 1 % de 10 000
    // (100 USD) solo se puede abrir 0,1 lotes.
    const volume = copyVolume({
      sourceVolume: 5,
      sourceEquity: 10_000,
      destEquity: 10_000,
      price: 1.1,
      sl: 1.09,
      contractSize: 100_000,
      riskPct: 1,
    });

    expect(volume).toBe(0.1);
  });

  it("descarta lotes por debajo del mínimo", () => {
    expect(
      copyVolume({
        sourceVolume: 0.01,
        sourceEquity: 1_000_000,
        destEquity: 100,
        price: 1.1,
        sl: 0,
        contractSize: 100_000,
        riskPct: 1,
      }),
    ).toBe(0);
  });
});

describe("planificación del espejo", () => {
  const contractSizes = { EURUSD: 100_000, XAUUSD: 100 };

  it("abre las posiciones nuevas del origen", () => {
    const plan = planMirror({
      source: SOURCE,
      openOrders: [],
      destTickets: [],
      sourceEquity: 10_000,
      destEquity: 10_000,
      riskPct: 1,
      maxPositions: 3,
      contractSizes,
    });

    expect(plan.opens.map((open) => open.sourceTicket)).toEqual(["101", "102"]);
    expect(plan.opens[0].volume).toBeGreaterThan(0);
    expect(plan.closes).toEqual([]);
  });

  it("cierra cuando el trader cierra y no vuelve a abrir la misma", () => {
    const plan = planMirror({
      source: [SOURCE[0]],
      openOrders: [
        { sourceTicket: "102", destTicket: "9002", symbol: "XAUUSD" },
      ],
      destTickets: ["9002"],
      sourceEquity: 10_000,
      destEquity: 10_000,
      riskPct: 1,
      maxPositions: 3,
      contractSizes,
    });

    expect(plan.closes).toEqual([
      {
        sourceTicket: "102",
        destTicket: "9002",
        reason: "origen cerrado",
      },
    ]);
    expect(plan.opens.map((open) => open.sourceTicket)).toEqual(["101"]);
  });

  it("da por cerrada una copia que ya no existe en el destino", () => {
    const plan = planMirror({
      source: SOURCE,
      openOrders: [
        { sourceTicket: "101", destTicket: "9001", symbol: "EURUSD" },
      ],
      destTickets: [],
      sourceEquity: 10_000,
      destEquity: 10_000,
      riskPct: 1,
      maxPositions: 3,
      contractSizes,
    });

    expect(plan.closes[0].reason).toBe("destino cerrado");
    expect(plan.opens.map((open) => open.sourceTicket)).toEqual(["102"]);
  });

  it("respeta el máximo de posiciones y los símbolos ausentes", () => {
    const plan = planMirror({
      source: SOURCE,
      openOrders: [
        { sourceTicket: "100", destTicket: "9000", symbol: "EURUSD" },
      ],
      destTickets: ["9000"],
      sourceEquity: 10_000,
      destEquity: 10_000,
      riskPct: 1,
      maxPositions: 2,
      contractSizes: { EURUSD: 100_000 },
    });

    expect(plan.opens.map((open) => open.sourceTicket)).toEqual(["101"]);
    expect(
      plan.skipped.find((skip) => skip.sourceTicket === "102")?.reason,
    ).toContain("símbolo");
    expect(
      plan.skipped.find((skip) => skip.sourceTicket === "101")?.reason,
    ).toBeUndefined();
  });
});
