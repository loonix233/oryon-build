import { describe, expect, it } from "vitest";
import {
  DEFAULT_RETENTION_DAYS,
  retentionCutoff,
} from "@/lib/telegram/retention";

describe("retención de la bandeja de Telegram", () => {
  it("con 0 días no borra nunca", () => {
    expect(retentionCutoff(0)).toBeNull();
  });

  it("con un valor negativo o inválido tampoco borra", () => {
    expect(retentionCutoff(-3)).toBeNull();
    expect(retentionCutoff(Number.NaN)).toBeNull();
    expect(retentionCutoff(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("7 días deja el corte exactamente 7 días atrás", () => {
    const now = Date.UTC(2026, 0, 10, 12, 0, 0);
    expect(retentionCutoff(7, now)?.toISOString()).toBe(
      "2026-01-03T12:00:00.000Z",
    );
  });

  it("1 día deja el corte 24 horas atrás", () => {
    const now = Date.UTC(2026, 0, 10, 12, 0, 0);
    expect(retentionCutoff(1, now)?.toISOString()).toBe(
      "2026-01-09T12:00:00.000Z",
    );
  });

  it("redondea los días hacia abajo", () => {
    const now = Date.UTC(2026, 0, 10, 12, 0, 0);
    expect(retentionCutoff(2.9, now)?.toISOString()).toBe(
      "2026-01-08T12:00:00.000Z",
    );
  });

  it("la retención por defecto son 7 días", () => {
    expect(DEFAULT_RETENTION_DAYS).toBe(7);
  });
});
