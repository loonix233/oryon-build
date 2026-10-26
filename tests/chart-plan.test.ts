import { describe, expect, it } from "vitest";
import { parseChartPlan } from "@/lib/ai/chart-plan";

const base = {
  action: "long",
  entry: 100,
  stop: 97,
  target: 106,
  confidence: 62,
  horizon: "próximas 12 velas",
  rationale: "El precio recupera la media y el impulso acompaña.",
  invalidation: "Cierre por debajo de 97.",
};

describe("parseChartPlan", () => {
  it("acepta un largo coherente", () => {
    expect(parseChartPlan(base)).toEqual(base);
  });

  it("acepta un corto coherente", () => {
    const plan = parseChartPlan({
      ...base,
      action: "short",
      stop: 106,
      target: 94,
    });

    expect(plan?.action).toBe("short");
    expect(plan?.target).toBe(94);
  });

  it("fuerza niveles nulos cuando la acción es esperar", () => {
    const plan = parseChartPlan({
      action: "wait",
      entry: 100,
      stop: 97,
      target: 106,
      confidence: 30,
      rationale: "Sin señal clara.",
    });

    expect(plan).toMatchObject({
      action: "wait",
      entry: null,
      stop: null,
      target: null,
      confidence: 30,
    });
  });

  it("rechaza niveles incoherentes", () => {
    expect(parseChartPlan({ ...base, stop: 101 })).toBeNull();
    expect(parseChartPlan({ ...base, target: 100 })).toBeNull();
    expect(
      parseChartPlan({ ...base, action: "short", stop: 99, target: 94 }),
    ).toBeNull();
  });

  it("rechaza precios no válidos y largos sin razonamiento", () => {
    expect(parseChartPlan({ ...base, entry: 0 })).toBeNull();
    expect(parseChartPlan({ ...base, stop: "97" })).toBeNull();
    expect(parseChartPlan({ ...base, rationale: "   " })).toBeNull();
  });

  it("rechaza acciones desconocidas y valores que no son objeto", () => {
    expect(parseChartPlan({ ...base, action: "comprar" })).toBeNull();
    expect(parseChartPlan(null)).toBeNull();
    expect(parseChartPlan("long")).toBeNull();
  });

  it("acota la confianza y recorta los textos", () => {
    const plan = parseChartPlan({
      ...base,
      confidence: 180,
      rationale: `  ${"x".repeat(900)}  `,
    });

    expect(plan?.confidence).toBe(100);
    expect(plan?.rationale).toHaveLength(700);

    expect(parseChartPlan({ ...base, confidence: -20 })?.confidence).toBe(0);
    expect(parseChartPlan({ ...base, confidence: 49.6 })?.confidence).toBe(50);
  });
});
