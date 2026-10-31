import { describe, expect, it } from "vitest";
import { marketClosedNow } from "@/lib/live/session";

function at(iso: string): Date {
  return new Date(iso);
}

describe("sesión de mercado", () => {
  it("considera abierto el viernes por la mañana", () => {
    expect(marketClosedNow("forex", at("2026-10-30T10:00:00Z"))).toBe(false);
  });

  it("cierra el viernes a las 21:00 UTC", () => {
    expect(marketClosedNow("forex", at("2026-10-30T20:59:00Z"))).toBe(false);
    expect(marketClosedNow("forex", at("2026-10-30T21:00:00Z"))).toBe(true);
  });

  it("cierra todo el sábado", () => {
    expect(marketClosedNow("forex", at("2026-10-31T00:00:00Z"))).toBe(true);
    expect(marketClosedNow("forex", at("2026-10-31T12:00:00Z"))).toBe(true);
    expect(marketClosedNow("forex", at("2026-10-31T23:59:00Z"))).toBe(true);
  });

  it("reabre el domingo a las 22:00 UTC", () => {
    expect(marketClosedNow("forex", at("2026-11-01T21:59:00Z"))).toBe(true);
    expect(marketClosedNow("forex", at("2026-11-01T22:00:00Z"))).toBe(false);
  });


  it("no cierra la cripto nunca", () => {
    expect(marketClosedNow("crypto", at("2026-10-31T12:00:00Z"))).toBe(false);
    expect(marketClosedNow("crypto", at("2026-11-01T03:00:00Z"))).toBe(false);
  });
});
