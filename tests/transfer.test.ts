import { describe, expect, it } from "vitest";
import {
  createStrategyExport,
  parseStrategyImport,
  STRATEGY_EXPORT_FORMAT,
} from "@/lib/strategy/transfer";
import { cloneStrategy, emaCrossStrategy } from "@/lib/strategy/presets";

describe("import/export de estrategias", () => {
  it("exporta con formato y versión", () => {
    const payload = createStrategyExport(emaCrossStrategy, new Date("2026-01-01T00:00:00Z"));

    expect(payload.format).toBe(STRATEGY_EXPORT_FORMAT);
    expect(payload.formatVersion).toBe(1);
    expect(payload.exportedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(payload.strategy.name).toBe(emaCrossStrategy.name);
  });

  it("importa un archivo envuelto", () => {
    const parsed = parseStrategyImport({
      format: STRATEGY_EXPORT_FORMAT,
      formatVersion: 1,
      strategy: cloneStrategy(emaCrossStrategy),
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.strategy.symbol).toBe(emaCrossStrategy.symbol);
      expect(parsed.formatVersion).toBe(1);
    }
  });

  it("importa una estrategia suelta", () => {
    const parsed = parseStrategyImport(cloneStrategy(emaCrossStrategy));
    expect(parsed.ok).toBe(true);
  });

  it("rechaza JSON que no cumple el esquema", () => {
    const parsed = parseStrategyImport({
      strategy: { schemaVersion: 1, name: "rota" },
    });

    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.errors.length).toBeGreaterThan(0);
    }
  });
});
