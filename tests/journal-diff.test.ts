import { describe, expect, it } from "vitest";
import { normalizeTags } from "@/lib/journal/schema";
import { diffStrategies } from "@/lib/strategy/diff";
import { emaCrossStrategy } from "@/lib/strategy/presets";

describe("diario de operaciones", () => {
  it("normaliza etiquetas sin duplicados", () => {
    expect(normalizeTags("Ruptura, londres, ruptura,  disciplina ")).toBe(
      "Ruptura, londres, disciplina",
    );
  });
});

describe("historial de versiones", () => {
  it("marca la primera versión como inicial", () => {
    const changes = diffStrategies(null, emaCrossStrategy);
    expect(changes[0].label).toBe("Versión inicial");
  });

  it("describe cambios de riesgo y costes", () => {
    const next = {
      ...emaCrossStrategy,
      risk: { ...emaCrossStrategy.risk, positionSizePct: 25 },
      costs: { ...emaCrossStrategy.costs, spreadPct: 0.05 },
    };
    const changes = diffStrategies(emaCrossStrategy, next);
    expect(changes.some((change) => change.label === "Tamaño (% del equity)")).toBe(
      true,
    );
    expect(changes.some((change) => change.label === "Spread (%)")).toBe(true);
  });
});
