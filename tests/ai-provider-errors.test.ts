import { afterEach, describe, expect, it, vi } from "vitest";
import { testAiConnection } from "@/lib/ai/client";
import type { AiConfig } from "@/lib/ai/config";

const config: AiConfig = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "sk-prueba",
  model: "gpt-4o-mini",
  protocol: "openai",
  local: false,
  configured: true,
  source: "user",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json", ...headers },
        }),
    ),
  );
}

describe("errores del proveedor de IA", () => {
  it("detecta la falta de saldo de OpenAI", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubResponse(429, {
      error: {
        message: "You have no credits remaining. Add credits to continue using the API.",
        type: "insufficient_quota",
        code: "credit_balance_exhausted",
      },
    });

    const result = await testAiConnection(config);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("insufficient_quota");
    expect(result.message).toContain("OpenAI no tiene saldo");
  });

  it("distingue un límite temporal e incluye la espera", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubResponse(
      429,
      { error: { message: "Rate limit reached", type: "rate_limit_error" } },
      { "retry-after": "12" },
    );

    const result = await testAiConnection(config);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("rate_limited");
    expect(result.message).toContain("12 s");
  });

  it("detecta una clave sin permisos", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubResponse(401, {
      error: { message: "Incorrect API key provided", type: "invalid_request_error" },
    });

    const result = await testAiConnection(config);
    expect(result.code).toBe("unauthorized");
  });

  it("considera correcta una respuesta con texto", async () => {
    stubResponse(200, { choices: [{ message: { content: "OK" } }] });
    const result = await testAiConnection(config);
    expect(result.ok).toBe(true);
  });
});
