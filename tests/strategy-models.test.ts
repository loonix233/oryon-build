import { describe, expect, it } from "vitest";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import {
  DEFAULT_MODEL,
  TRADING_MODELS,
  applyModelSettings,
  loadModelTemplate,
  modelInfo,
  modelTemplate,
} from "@/lib/strategy/models";
import { validateStrategy } from "@/lib/strategy/schema";

describe("modelos de bot del laboratorio", () => {
  it("todos los modelos tienen etiqueta y nivel de soporte", () => {
    expect(TRADING_MODELS).toHaveLength(8);
    for (const model of TRADING_MODELS) {
      expect(model.label.length).toBeGreaterThan(0);
      expect(model.description.length).toBeGreaterThan(0);
      expect(["full", "approx", "label"]).toContain(model.support);
    }
    expect(modelInfo(undefined).id).toBe(DEFAULT_MODEL);
  });

  it("las plantillas simulables son estrategias válidas", () => {
    for (const model of TRADING_MODELS) {
      const template = modelTemplate(model.id);
      if (model.support === "label") {
        expect(template).toBeNull();
        continue;
      }
      expect(template).not.toBeNull();
      const parsed = validateStrategy(template);
      expect(parsed.ok, `${model.id}: ${!parsed.ok ? parsed.errors.join("; ") : ""}`).toBe(true);
      expect(template?.model).toBe(model.id);
      expect(template?.timeframe).toBe(model.timeframe);
    }
  });

  it("aplicar ajustes conserva las reglas que ha escrito el usuario", () => {
    for (const model of TRADING_MODELS) {
      const next = applyModelSettings(emaCrossStrategy, model.id);
      expect(next.model).toBe(model.id);
      expect(next.indicators).toEqual(emaCrossStrategy.indicators);
      expect(next.entry).toEqual(emaCrossStrategy.entry);
      expect(next.exit).toEqual(emaCrossStrategy.exit);
      if (model.support !== "label") {
        expect(next.timeframe).toBe(model.timeframe);
      }
    }
  });

  it("cargar la plantilla conserva mercado, símbolo y nombre", () => {
    const next = loadModelTemplate(emaCrossStrategy, "dayTrading");
    expect(next).not.toBeNull();
    expect(next?.name).toBe(emaCrossStrategy.name);
    expect(next?.market).toBe(emaCrossStrategy.market);
    expect(next?.symbol).toBe(emaCrossStrategy.symbol);
    expect(next?.direction).toBe(emaCrossStrategy.direction);
    expect(next?.model).toBe("dayTrading");
    expect(next?.timeFilter?.enabled).toBe(true);
  });

  it("los modelos no simulables no cargan plantilla", () => {
    expect(loadModelTemplate(emaCrossStrategy, "arbitrage")).toBeNull();
    expect(loadModelTemplate(emaCrossStrategy, "martingale")).toBeNull();
  });

  it("un JSON antiguo sin modelo sigue siendo válido", () => {
    const legacy = { ...emaCrossStrategy } as Record<string, unknown>;
    delete legacy.model;
    const parsed = validateStrategy(legacy);
    expect(parsed.ok).toBe(true);
  });
});
