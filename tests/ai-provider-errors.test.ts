import { afterEach, describe, expect, it, vi } from "vitest";
import { requestAiJson, testAiConnection } from "@/lib/ai/client";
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
  vi.useRealTimers();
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

  it("reintenta con el modelo que sugiere Gemini", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        urls.push(String(input));
        if (urls.length % 2 === 1) {
          return new Response(
            JSON.stringify({
              error: {
                code: 404,
                message:
                  "This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.8-flash.",
              },
            }),
            { status: 404 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200 },
        );
      }),
    );

    const gemini: AiConfig = {
      ...config,
      protocol: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-2.5-flash",
    };

    const test = await testAiConnection(gemini);
    expect(test.ok).toBe(true);
    expect(test.model).toBe("gemini-3.8-flash");
    expect(urls[1]).toContain("gemini-3.8-flash");

    const json = await requestAiJson("sistema", "usuario", 0.1, gemini);
    expect(json.ok).toBe(true);
    expect(urls.length).toBe(4);
    expect(urls[3]).toContain("gemini-3.8-flash");
  });

  it("si la API activa se queda sin cuota, usa la siguiente guardada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(
            JSON.stringify({
              error: {
                message: "You exceeded your current quota",
                type: "insufficient_quota",
              },
            }),
            { status: 429 },
          );
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"ok":true}' } }],
          }),
          { status: 200 },
        );
      }),
    );

    const primary: AiConfig = {
      ...config,
      model: "gpt-4o-mini",
      fallbacks: [
        {
          ...config,
          id: "respaldo",
          model: "gpt-4o",
          apiKey: "sk-respaldo",
        },
      ],
    };

    const result = await requestAiJson("sistema", "usuario", 0.1, primary);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.model).toBe("gpt-4o");
    expect(calls).toBe(2);
  });

  it("si Gemini agota la cuota diaria, prueba el modelo lite", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        urls.push(String(input));
        if (urls.length === 1) {
          return new Response(
            JSON.stringify({
              error: {
                code: 429,
                message:
                  "You exceeded your current quota, please check your plan. Quota exceeded for metric: generate_content_free_tier_requests, limit: 20, model: gemini-2.5-flash",
              },
            }),
            { status: 429 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200 },
        );
      }),
    );

    const gemini: AiConfig = {
      ...config,
      protocol: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-2.5-flash",
    };

    const result = await requestAiJson("sistema", "usuario", 0.1, gemini);
    expect(result.ok).toBe(true);
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("gemini-2.5-flash-lite");
  });

  it("el fallback lite usa la misma generación que el modelo configurado", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        urls.push(String(input));
        if (urls.length === 1) {
          return new Response(
            JSON.stringify({
              error: {
                code: 429,
                message:
                  "Quota exceeded for metric: generate_content_free_tier_requests, limit: 20, model: gemini-3.6-flash, description: Generate content requests per day limit exceeded on Free Tier.",
              },
            }),
            { status: 429 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200 },
        );
      }),
    );

    const gemini: AiConfig = {
      ...config,
      protocol: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-3.5-flash",
    };

    const result = await requestAiJson("sistema", "usuario", 0.1, gemini);
    expect(result.ok).toBe(true);
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("gemini-3.5-flash-lite");
    expect(urls[1]).not.toContain("gemini-2.5-flash-lite");
  });

  it("reintenta un 503 pasajero y termina bien", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls <= 2) {
          return new Response(
            JSON.stringify({
              error: {
                code: 503,
                message:
                  "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
                status: "UNAVAILABLE",
              },
            }),
            { status: 503 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200 },
        );
      }),
    );

    const gemini: AiConfig = {
      ...config,
      protocol: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-2.5-flash",
    };

    const pending = requestAiJson("sistema", "usuario", 0.1, gemini);
    await vi.advanceTimersByTimeAsync(10_000);
    const result = await pending;

    expect(result.ok).toBe(true);
    expect(calls).toBe(3);
  });

  it("reintenta el 429 por minuto de Gemini sin gastar el fallback diario", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(
            JSON.stringify({
              error: {
                code: 429,
                message:
                  "You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://aistudio.google.com/docs/rate-limits.",
                status: "RESOURCE_EXHAUSTED",
              },
            }),
            { status: 429 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200 },
        );
      }),
    );

    const gemini: AiConfig = {
      ...config,
      protocol: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-3.5-flash",
    };

    const pending = requestAiJson("sistema", "usuario", 0.1, gemini);
    await vi.advanceTimersByTimeAsync(10_000);
    const result = await pending;

    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
  });

  it("explica la saturación cuando no hay modelo alternativo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.useFakeTimers();
    stubResponse(503, {
      error: {
        code: 503,
        message: "This model is currently experiencing high demand.",
        status: "UNAVAILABLE",
      },
    });

    const pending = requestAiJson("sistema", "usuario", 0.1, config);
    await vi.advanceTimersByTimeAsync(20_000);
    const result = await pending;

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("provider_unavailable");
      expect(result.error).toContain("no está disponible");
    }
  });
});
