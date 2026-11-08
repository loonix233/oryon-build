import { beforeEach, describe, expect, it } from "vitest";
import { retryAfterSeconds } from "@/components/useRetryCountdown";
import {
  blockedFor,
  checkRateLimit,
  clearKey,
  clientKey,
  emailKey,
  limitCalculation,
  resetRateLimits,
  setBlock,
  takeWindow,
} from "@/lib/rate-limit";

const WINDOW = { limit: 2, windowMs: 1_000 };

describe("rate limit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("deja pasar hasta el límite y descuenta plazas", () => {
    expect(checkRateLimit("a", { ...WINDOW, now: 1_000 })).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit("a", { ...WINDOW, now: 1_000 })).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
  });

  it("bloquea al agotar el cupo y dice cuánto esperar", () => {
    checkRateLimit("a", { ...WINDOW, now: 1_000 });
    checkRateLimit("a", { ...WINDOW, now: 1_000 });

    const blocked = checkRateLimit("a", { ...WINDOW, now: 1_500 });

    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(1);
  });

  it("no alarga el castigo con cada intento bloqueado", () => {
    checkRateLimit("a", { ...WINDOW, now: 1_000 });
    checkRateLimit("a", { ...WINDOW, now: 1_000 });
    checkRateLimit("a", { ...WINDOW, now: 1_200 });
    checkRateLimit("a", { ...WINDOW, now: 1_600 });

    expect(checkRateLimit("a", { ...WINDOW, now: 2_000 }).allowed).toBe(true);
  });

  it("libera plazas al pasar la ventana", () => {
    checkRateLimit("a", { ...WINDOW, now: 1_000 });
    checkRateLimit("a", { ...WINDOW, now: 1_000 });

    expect(checkRateLimit("a", { ...WINDOW, now: 1_999 }).allowed).toBe(false);
    expect(checkRateLimit("a", { ...WINDOW, now: 2_000 }).allowed).toBe(true);
  });

  it("lleva cuentas separadas por clave", () => {
    checkRateLimit("a", { ...WINDOW, now: 1_000 });
    checkRateLimit("a", { ...WINDOW, now: 1_000 });

    expect(checkRateLimit("b", { ...WINDOW, now: 1_000 }).allowed).toBe(true);
  });

  it("toma la primera IP de x-forwarded-for y cae a x-real-ip", () => {
    const forwarded = new Request("http://localhost/api/backtest", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    });
    const real = new Request("http://localhost/api/backtest", {
      headers: { "x-real-ip": "198.51.100.4" },
    });
    const local = new Request("http://localhost/api/backtest");

    expect(clientKey(forwarded)).toBe("203.0.113.7");
    expect(clientKey(real)).toBe("198.51.100.4");
    expect(clientKey(local)).toBe("local");
  });

  it("devuelve 429 con Retry-After al agotar el cupo de un grupo", async () => {
    const request = new Request("http://localhost/api/backtest");

    for (let i = 0; i < 40; i += 1) {
      expect(await limitCalculation(request, "backtest")).toBeNull();
    }

    const blocked = await limitCalculation(request, "backtest");

    expect(blocked?.status).toBe(429);
    expect(Number(blocked?.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("takeWindow funciona con el fallback en memoria", async () => {
    const key = "probe:take-window";

    expect((await takeWindow(key, { limit: 1, windowMs: 1_000 })).allowed).toBe(
      true,
    );
    expect((await takeWindow(key, { limit: 1, windowMs: 1_000 })).allowed).toBe(
      false,
    );
  });

  it("bloquea y libera una clave", async () => {
    await setBlock("probe:block", 1_000);
    expect(await blockedFor("probe:block")).toBeGreaterThan(0);

    await clearKey("probe:block");
    expect(await blockedFor("probe:block")).toBe(0);
  });

  it("el hash de correo es estable y no expone el original", () => {
    const first = emailKey("  Hugo@Example.com ");
    const second = emailKey("hugo@example.com");

    expect(first).toBe(second);
    expect(first).not.toContain("@");
    expect(first).toHaveLength(32);
  });
});

describe("retryAfterSeconds", () => {
  it("lee la cabecera Retry-After de un 429", () => {
    const response = new Response("{}", {
      status: 429,
      headers: { "Retry-After": "12" },
    });

    expect(retryAfterSeconds(response)).toBe(12);
  });

  it("asume un minuto si el 429 no trae cabecera válida", () => {
    expect(retryAfterSeconds(new Response("{}", { status: 429 }))).toBe(60);
  });

  it("ignora las respuestas que no son 429", () => {
    expect(retryAfterSeconds(new Response("{}", { status: 200 }))).toBeNull();
  });
});
