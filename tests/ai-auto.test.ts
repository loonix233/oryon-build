import { describe, expect, it } from "vitest";
import { candidateProvidersForKey, pickModel } from "@/lib/ai/auto";

describe("conexión rápida con solo la clave", () => {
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
  });

  it("prueba OpenAI y luego DeepSeek cuando el prefijo es ambiguo", () => {
    expect(candidateProvidersForKey("sk-abc").map((p) => p.id)).toEqual([
      "openai",
      "deepseek",
    ]);
  });

  it("no adivina proveedores con claves desconocidas", () => {
    expect(candidateProvidersForKey("clave-inventada")).toEqual([]);
    expect(candidateProvidersForKey("")).toEqual([]);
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
