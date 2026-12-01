import { describe, expect, it } from "vitest";
import {
  madridDayKey,
  madridDayStart,
  madridMonthStart,
  madridNextDayStart,
} from "@/lib/time/madrid";
import { resolveTrustedNow } from "@/lib/time/clock";

describe("ventana diaria de Madrid", () => {
  it("empieza a medianoche peninsular en invierno (UTC+1)", () => {
    const start = madridDayStart(new Date("2026-01-15T10:00:00Z"));
    expect(start.toISOString()).toBe("2026-01-14T23:00:00.000Z");
  });

  it("empieza a medianoche peninsular en verano (UTC+2)", () => {
    const start = madridDayStart(new Date("2026-06-15T10:00:00Z"));
    expect(start.toISOString()).toBe("2026-06-14T22:00:00.000Z");
  });

  it("respeta el día del cambio de hora de marzo", () => {
    const start = madridDayStart(new Date("2026-03-29T12:00:00Z"));
    expect(start.toISOString()).toBe("2026-03-28T23:00:00.000Z");
  });

  it("respeta el día del cambio de hora de octubre", () => {
    const start = madridDayStart(new Date("2026-10-25T12:00:00Z"));
    expect(start.toISOString()).toBe("2026-10-24T22:00:00.000Z");
  });

  it("cambia de día justo a las 00:00 de Madrid", () => {
    const before = new Date("2026-11-25T22:59:59Z");
    const after = new Date("2026-11-25T23:00:00Z");
    expect(madridDayKey(before)).toBe("2026-11-25");
    expect(madridDayKey(after)).toBe("2026-11-26");
    expect(madridDayStart(after).toISOString()).toBe(
      "2026-11-25T23:00:00.000Z",
    );
  });

  it("calcula la próxima medianoche peninsular", () => {
    expect(
      madridNextDayStart(new Date("2026-01-15T10:00:00Z")).toISOString(),
    ).toBe("2026-01-15T23:00:00.000Z");
    expect(
      madridNextDayStart(new Date("2026-06-15T10:00:00Z")).toISOString(),
    ).toBe("2026-06-15T22:00:00.000Z");
  });

  it("la próxima medianoche respeta los cambios de hora", () => {
    expect(
      madridNextDayStart(new Date("2026-03-29T12:00:00Z")).toISOString(),
    ).toBe("2026-03-29T22:00:00.000Z");
    expect(
      madridNextDayStart(new Date("2026-10-25T12:00:00Z")).toISOString(),
    ).toBe("2026-10-25T23:00:00.000Z");
  });

  it("el mes empieza el día 1 a medianoche peninsular", () => {
    expect(madridMonthStart(new Date("2026-11-15T10:00:00Z")).toISOString()).toBe(
      "2026-10-31T23:00:00.000Z",
    );
    expect(madridMonthStart(new Date("2026-06-15T10:00:00Z")).toISOString()).toBe(
      "2026-05-31T22:00:00.000Z",
    );
    expect(madridMonthStart(new Date("2026-03-15T10:00:00Z")).toISOString()).toBe(
      "2026-02-28T23:00:00.000Z",
    );
  });

  it("cambia de mes justo a las 00:00 del día 1", () => {
    const before = new Date("2026-10-31T22:59:59Z");
    const after = new Date("2026-10-31T23:00:00Z");
    expect(madridMonthStart(before).toISOString()).toBe(
      "2026-09-30T22:00:00.000Z",
    );
    expect(madridMonthStart(after).toISOString()).toBe(
      "2026-10-31T23:00:00.000Z",
    );
  });
});

describe("reloj de confianza", () => {
  it("manda la hora del servidor aunque el PC vaya adelantado", () => {
    expect(
      resolveTrustedNow({ local: 9_000, remote: 5_000, anchor: 4_000 }),
    ).toBe(5_000);
  });

  it("sin conexión usa el último valor fiable, no el reloj del PC", () => {
    expect(
      resolveTrustedNow({ local: 9_000, remote: null, anchor: 4_000 }),
    ).toBe(4_000);
  });

  it("sin conexión ni ancla previa cae al reloj local", () => {
    expect(
      resolveTrustedNow({ local: 9_000, remote: null, anchor: null }),
    ).toBe(9_000);
  });
});
