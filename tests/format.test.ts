import { describe, expect, it } from "vitest";
import { formatNumber, formatPct, formatPrice } from "@/lib/format";

describe("format", () => {
  it("formatea porcentajes con signo y coma decimal", () => {
    expect(formatPct(1.234)).toBe("+1,23%");
    expect(formatPct(-2.5)).toBe("-2,50%");
    expect(formatPct(0)).toBe("+0,00%");
    expect(formatPct(12.3456, 1)).toBe("+12,3%");
  });

  it("formatea números en es-ES", () => {
    expect(formatNumber(12345.5, 2)).toBe("12.345,50");
    expect(formatNumber(0.5, 0)).toBe("1");
  });

  it("elige decimales de precio según la escala", () => {
    expect(formatPrice(64000)).toBe("64.000,00");
    expect(formatPrice(1.085)).toBe("1,0850");
    expect(formatPrice(0.00012)).toBe("0,000120");
  });
});
