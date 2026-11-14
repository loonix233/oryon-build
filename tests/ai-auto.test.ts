import { afterEach, describe, expect, it, vi } from "vitest";
import {
  candidateProvidersForKey,
  fetchProviderModels,
  normalizeApiKey,
  pickFallbackModel,
  pickModel,
  providerById,
} from "@/lib/ai/auto";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("conexión rápida con solo la clave", () => {
  it("limpia comillas, Bearer y líneas de .env", () => {
    expect(normalizeApiKey('  "sk-proj-abc123"  ')).toBe("sk-proj-abc123");
    expect(normalizeApiKey("Bearer sk-proj-abc123")).toBe("sk-proj-abc123");
    expect(normalizeApiKey("OPENAI_API_KEY=sk-proj-abc123")).toBe(
      "sk-proj-abc123",
    );
    expect(normalizeApiKey("export OPENAI_API_KEY='sk-proj-abc123'")).toBe(
      "sk-proj-abc123",
    );
    expect(normalizeApiKey(" gsk_abc123 ")).toBe("gsk_abc123");
    expect(normalizeApiKey("mi clave es sk-proj-abc123, gracias")).toBe(
      "sk-proj-abc123",
    );
  });

  it("reconoce los prefijos inequívocos", () => {
    expect(candidateProvidersForKey("sk-ant-api03-abc").map((p) => p.id)).toEqual([
      "anthropic",
    ]);
    expect(candidateProvidersForKey("sk-or-v1-abc").map((p) => p.id)).toEqual([
      "openrouter",
    ]);
    expect(candidateProvidersForKey("gsk_abc").map((p) => p.id)).toEqual([
      "groq",
    ]);
    expect(candidateProvidersForKey("AIzaSyABC").map((p) => p.id)).toEqual([
      "gemini",
    ]);
    expect(candidateProvidersForKey("AQ.Ab8RN6L-eQ9I-test").map((p) => p.id)).toEqual([
      "gemini",
    ]);
    expect(candidateProvidersForKey("xai-abc").map((p) => p.id)).toEqual([
      "xai",
    ]);
    expect(candidateProvidersForKey("sk-proj-abc").map((p) => p.id)).toEqual([
      "openai",
    ]);
    expect(candidateProvidersForKey("pplx-abc").map((p) => p.id)).toEqual([
      "perplexity",
    ]);
    expect(candidateProvidersForKey("fw_abc").map((p) => p.id)).toEqual([
      "fireworks",
    ]);
    expect(candidateProvidersForKey("csk-abc").map((p) => p.id)).toEqual([
      "cerebras",
    ]);
    expect(candidateProvidersForKey("github_pat_abc").map((p) => p.id)).toEqual([
      "github",
    ]);
    expect(candidateProvidersForKey("hf_abc").map((p) => p.id)).toEqual([
      "huggingface",
    ]);
    expect(candidateProvidersForKey("nvapi-abc").map((p) => p.id)).toEqual([
      "nvidia",
    ]);
  });

  it("prueba OpenAI, DeepSeek y Moonshot cuando el prefijo es ambiguo", () => {
    expect(candidateProvidersForKey("sk-abc").map((p) => p.id)).toEqual([
      "openai",
      "deepseek",
      "moonshot",
    ]);
  });

  it("deja elegir el proveedor cuando la clave no tiene prefijo conocido", () => {
    expect(candidateProvidersForKey("clave-inventada")).toEqual([]);
    expect(candidateProvidersForKey("")).toEqual([]);
    expect(providerById("together")?.baseUrl).toBe(
      "https://api.together.xyz/v1",
    );
    expect(providerById("no-existe")).toBeNull();
  });

  it("elige el primer modelo preferido que exista", () => {
    const groq = candidateProvidersForKey("gsk_abc")[0];
    expect(pickModel(groq, ["llama-3.1-8b-instant"])).toBe(
      "llama-3.1-8b-instant",
    );
    expect(pickModel(groq, ["llama-3.3-70b-versatile"])).toBe(
      "llama-3.3-70b-versatile",
    );
    expect(pickModel(groq, ["otro-modelo"])).toBeNull();
  });

  it("elige la versión flash más reciente de Gemini", () => {
    const gemini = providerById("gemini")!;
    expect(
      pickModel(gemini, [
        "gemini-2.5-flash",
        "gemini-3.7-flash",
        "gemini-3.8-flash",
        "gemini-3.8-flash-preview",
      ]),
    ).toBe("gemini-3.8-flash");
    expect(
      pickModel(gemini, [
        "gemini-2.5-flash",
        "gemini-3.5-flash",
        "gemini-3.8-flash",
      ]),
    ).toBe("gemini-3.5-flash");
    expect(pickModel(gemini, ["gemini-2.5-flash", "gemini-flash-latest"])).toBe(
      "gemini-flash-latest",
    );
  });

  it("elige un modelo de reserva si el preset ya no existe", () => {
    expect(
      pickFallbackModel([
        "text-embedding-3-small",
        "gpt-4o",
        "gpt-4o-mini",
      ]),
    ).toBe("gpt-4o-mini");
    expect(
      pickFallbackModel(["claude-opus-4", "claude-3-5-haiku-latest"]),
    ).toBe("claude-3-5-haiku-latest");
    expect(pickFallbackModel(["text-embedding-3-small"])).toBeNull();
  });

  it("parsea las listas de modelos de OpenAI y Gemini", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ data: [{ id: "gpt-4o-mini" }] }), {
          status: 200,
        }),
      ),
    );
    expect(
      await fetchProviderModels(providerById("openai")!, "sk-prueba"),
    ).toEqual({ ok: true, models: ["gpt-4o-mini"] });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ models: [{ name: "models/gemini-2.5-flash" }] }),
          { status: 200 },
        ),
      ),
    );
    expect(
      await fetchProviderModels(providerById("gemini")!, "AIza-prueba"),
    ).toEqual({ ok: true, models: ["gemini-2.5-flash"] });
  });

  it("conserva el código HTTP cuando el proveedor rechaza la clave", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("unauthorized", { status: 401 })),
    );
    expect(
      await fetchProviderModels(providerById("openai")!, "sk-prueba"),
    ).toEqual({ ok: false, status: 401 });
  });
});
