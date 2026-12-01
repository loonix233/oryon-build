import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    usageEvent: {
      aggregate: vi.fn(),
    },
  },
}));
vi.mock("@/lib/billing/schema", () => ({
  ensureBillingSchema: vi.fn(async () => undefined),
}));

import { prisma } from "@/lib/db";
import {
  checkDesktopDailyQuota,
  desktopDailyLimit,
} from "@/lib/billing/quota";

const aggregate = vi.mocked(prisma.usageEvent.aggregate);

afterEach(() => {
  vi.unstubAllEnvs();
  aggregate.mockReset();
});

describe("límite diario de la app", () => {
  it("no limita por defecto", () => {
    vi.stubEnv("ORYON_DESKTOP_DAILY_BACKTESTS", "");
    vi.stubEnv("ORYON_DESKTOP_DAILY_AI", "");
    expect(desktopDailyLimit("backtest")).toBe(0);
    expect(desktopDailyLimit("ai")).toBe(0);
  });

  it("permite cambiar el límite por entorno", () => {
    vi.stubEnv("ORYON_DESKTOP_DAILY_BACKTESTS", "3");
    vi.stubEnv("ORYON_DESKTOP_DAILY_AI", "2");
    expect(desktopDailyLimit("backtest")).toBe(3);
    expect(desktopDailyLimit("ai")).toBe(2);
  });

  it("no limita fuera de la app de escritorio", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "false");
    const result = await checkDesktopDailyQuota("user-1", "backtest");
    expect(result.limited).toBe(false);
    expect(aggregate).not.toHaveBeenCalled();
  });

  it("bloquea el segundo backtest del día", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "true");
    vi.stubEnv("ORYON_DESKTOP_DAILY_BACKTESTS", "1");
    aggregate.mockResolvedValue({ _sum: { amount: 1 } } as never);

    const result = await checkDesktopDailyQuota("user-1", "backtest");
    expect(result.limited).toBe(true);
    expect(result.limit).toBe(1);
    expect(result.used).toBe(1);
    expect(result.message).toContain("Has completado los usos diarios");
    expect(result.message).toContain("Podrás volver a usarlo en");
    expect(result.resetAt).toBeTruthy();
    expect(result.remainingMs).toBeGreaterThan(0);
  });

  it("deja pasar el primero", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "true");
    vi.stubEnv("ORYON_DESKTOP_DAILY_AI", "1");
    aggregate.mockResolvedValue({ _sum: { amount: 0 } } as never);

    const result = await checkDesktopDailyQuota("user-1", "ai");
    expect(result.limited).toBe(false);
  });
});
