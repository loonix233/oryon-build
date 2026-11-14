import { describe, expect, it } from "vitest";
import {
  candidateProvidersForKey,
  normalizeApiKey,
  pickModel,
  providerById,
} from "@/lib/ai/auto";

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
});
