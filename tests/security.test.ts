import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkEmailActionAttempt,
  checkLoginAttempt,
  checkRegisterAttempt,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/security/auth-rate-limit";
import { buildCsp, STATIC_SECURITY_HEADERS } from "@/lib/security/headers";
import { isTrustedOrigin } from "@/lib/security/origin";
import { resetRateLimits } from "@/lib/rate-limit";

function loginRequest(ip = "203.0.113.10"): Request {
  return new Request("https://app.example/api/auth/login", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
  });
}

describe("rate limit de autenticación", () => {
  beforeEach(() => {
    resetRateLimits();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("bloquea el correo tras cinco fallos de contraseña", async () => {
    const request = loginRequest();
    const email = "victim@example.com";

    for (let i = 0; i < 5; i += 1) {
      await recordLoginFailure(request, email);
    }

    const blocked = await checkLoginAttempt(request, email);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("un login correcto limpia el castigo del correo", async () => {
    const request = loginRequest();
    const email = "person@example.com";

    for (let i = 0; i < 5; i += 1) {
      await recordLoginFailure(request, email);
    }
    expect((await checkLoginAttempt(request, email)).allowed).toBe(false);

    await recordLoginSuccess(request, email);
    expect((await checkLoginAttempt(request, email)).allowed).toBe(true);
  });

  it("el segundo bloqueo dura más que el primero", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const request = loginRequest();
    const email = "repeat@example.com";

    for (let i = 0; i < 5; i += 1) {
      await recordLoginFailure(request, email);
    }
    const first = await checkLoginAttempt(request, email);
    expect(first.allowed).toBe(false);

    // Deja pasar el primer bloqueo y la ventana de fallos.
    vi.advanceTimersByTime(16 * 60_000);

    for (let i = 0; i < 5; i += 1) {
      await recordLoginFailure(request, email);
    }
    const second = await checkLoginAttempt(request, email);

    expect(second.allowed).toBe(false);
    expect(second.retryAfterSeconds).toBeGreaterThan(first.retryAfterSeconds);
  });

  it("limita los registros por IP y por correo", async () => {
    const request = loginRequest();
    const email = "new@example.com";

    expect((await checkRegisterAttempt(request, email)).allowed).toBe(true);
    expect((await checkRegisterAttempt(request, email)).allowed).toBe(true);
    expect((await checkRegisterAttempt(request, email)).allowed).toBe(true);

    const blocked = await checkRegisterAttempt(request, email);
    expect(blocked.allowed).toBe(false);
  });

  it("limita los enlaces de recuperación por correo", async () => {
    const request = loginRequest();
    const email = "reset@example.com";

    for (let i = 0; i < 3; i += 1) {
      expect(
        (await checkEmailActionAttempt(request, email, "forgot")).allowed,
      ).toBe(true);
    }

    expect(
      (await checkEmailActionAttempt(request, email, "forgot")).allowed,
    ).toBe(false);
  });
});

describe("comprobación de origen", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("acepta el mismo origen", () => {
    const request = new Request("https://app.example/api/auth/login", {
      headers: { origin: "https://app.example" },
    });
    expect(isTrustedOrigin(request)).toBe(true);
  });

  it("rechaza otro origen", () => {
    const request = new Request("https://app.example/api/auth/login", {
      headers: { origin: "https://evil.example" },
    });
    expect(isTrustedOrigin(request)).toBe(false);
  });

  it("rechaza Origin: null", () => {
    const request = new Request("https://app.example/api/auth/login", {
      headers: { origin: "null" },
    });
    expect(isTrustedOrigin(request)).toBe(false);
  });

  it("rechaza Sec-Fetch-Site cross-site sin Origin", () => {
    const request = new Request("https://app.example/api/auth/login", {
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(isTrustedOrigin(request)).toBe(false);
  });

  it("acepta peticiones de servidor sin cabeceras de navegador", () => {
    const request = new Request("https://app.example/api/runner/pull");
    expect(isTrustedOrigin(request)).toBe(true);
  });

  it("acepta el origen configurado en ORYON_APP_URL", () => {
    vi.stubEnv("ORYON_APP_URL", "https://oryon.example");
    const request = new Request("https://internal.example/api/auth/login", {
      headers: { origin: "https://oryon.example" },
    });
    expect(isTrustedOrigin(request)).toBe(true);
  });

  it("acepta orígenes extra configurados", () => {
    vi.stubEnv("ORYON_ALLOWED_ORIGINS", "https://office.example");
    const request = new Request("https://app.example/api/office/chat", {
      headers: { origin: "https://office.example" },
    });
    expect(isTrustedOrigin(request)).toBe(true);
  });
});

describe("CSP y cabeceras", () => {
  it("la CSP de producción es estricta y no permite eval", () => {
    const csp = buildCsp({ https: true });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src-attr 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).toContain("wss://stream.binance.com:9443");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("la CSP de desarrollo permite HMR y eval", () => {
    const csp = buildCsp({ dev: true, https: true });

    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("ws:");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("no fuerza HTTPS en local/escritorio sobre HTTP", () => {
    const csp = buildCsp({ https: false });
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("incluye las cabeceras estáticas esperadas", () => {
    const byKey = new Map(
      STATIC_SECURITY_HEADERS.map(({ key, value }) => [key, value]),
    );

    expect(byKey.get("X-Frame-Options")).toBe("DENY");
    expect(byKey.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byKey.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(byKey.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(byKey.get("Permissions-Policy")).toContain("camera=()");
  });
});
