import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { roundMoney, toNumber, toNumberOrNull } from "@/lib/money";

describe("conversión de importes Decimal", () => {
  it("convierte Decimal, número, texto y nulos", () => {
    expect(toNumber(new Prisma.Decimal("1.23456789"))).toBe(1.23456789);
    expect(toNumber(2.5)).toBe(2.5);
    expect(toNumber("3.75")).toBe(3.75);
    expect(toNumber(null)).toBe(0);
    expect(toNumber(undefined)).toBe(0);
    expect(toNumber("no-es-un-numero")).toBe(0);
  });

  it("mantiene el nulo cuando el importe es opcional", () => {
    expect(toNumberOrNull(null)).toBeNull();
    expect(toNumberOrNull(undefined)).toBeNull();
    expect(toNumberOrNull(new Prisma.Decimal("0.00000001"))).toBe(0.00000001);
    expect(toNumberOrNull(0)).toBe(0);
  });

  it("redondea dinero sin arrastrar ruido binario", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(1234.5678, 3)).toBe(1234.568);
  });
});
