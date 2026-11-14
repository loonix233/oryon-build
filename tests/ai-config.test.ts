import { afterEach, describe, expect, it, vi } from "vitest";
import {
  envAiConfig,
  isLocalAiUrl,
  normalizeBaseUrl,
  upgradeGeminiModel,
} from "@/lib/ai/config";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("configuración de IA", () => {
  it("cifra y descifra una clave sin guardarla en claro", () => {
    const original = "sk-prueba-1234567890";
    const encrypted = encryptSecret(original);

    expect(encrypted).not.toContain(original);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(decryptSecret(encrypted)).toBe(original);
    expect(decryptSecret("")).toBe("");
  });

  it("normaliza URLs y detecta proveedores locales", () => {
    expect(normalizeBaseUrl(" https://api.openai.com/v1/// ")).toBe(
      "https://api.openai.com/v1",
    );
    expect(isLocalAiUrl("http://localhost:11434/v1")).toBe(true);
    expect(isLocalAiUrl("http://127.0.0.1:1234/v1")).toBe(true);
    expect(isLocalAiUrl("https://api.openai.com/v1")).toBe(false);
    expect(isLocalAiUrl("no-es-una-url")).toBe(false);
  });

  it("usa las variables de entorno y respeta los valores por defecto", () => {
    vi.stubEnv("ORYON_AI_API_KEY", "sk-entorno");
    vi.stubEnv("ORYON_AI_BASE_URL", "https://openrouter.ai/api/v1");
    vi.stubEnv("ORYON_AI_MODEL", "openai/gpt-4o-mini");

    const config = envAiConfig();
    expect(config.configured).toBe(true);
    expect(config.baseUrl).toBe("https://openrouter.ai/api/v1");
    expect(config.model).toBe("openai/gpt-4o-mini");
    expect(config.source).toBe("env");
    expect(config.local).toBe(false);
  });

  it("considera configurado un proveedor local aunque no haya clave", () => {
    vi.stubEnv("ORYON_AI_BASE_URL", "http://127.0.0.1:11434/v1");
    vi.stubEnv("ORYON_AI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("ORYON_AI_MODEL", "llama3.2");

    const config = envAiConfig();
    expect(config.local).toBe(true);
    expect(config.configured).toBe(true);
    expect(config.apiKey).toBe("local");
  });

  it("usa el protocolo, la URL y el modelo por defecto de cada dialecto", () => {
    vi.stubEnv("ORYON_AI_API_KEY", "sk-entorno");
    vi.stubEnv("ORYON_AI_PROTOCOL", "anthropic");
    vi.stubEnv("ORYON_AI_BASE_URL", "");
    vi.stubEnv("ORYON_AI_MODEL", "");

    const anthropic = envAiConfig();
    expect(anthropic.protocol).toBe("anthropic");
    expect(anthropic.baseUrl).toBe("https://api.anthropic.com/v1");
    expect(anthropic.model).toBe("claude-sonnet-4-5");

    vi.stubEnv("ORYON_AI_PROTOCOL", "gemini");
    const gemini = envAiConfig();
    expect(gemini.baseUrl).toBe(
      "https://generativelanguage.googleapis.com/v1beta",
    );
    expect(gemini.model).toBe("gemini-3.8-flash");
  });

  it("deduce el protocolo por la URL cuando no se indica", () => {
    vi.stubEnv("ORYON_AI_API_KEY", "sk-entorno");
    vi.stubEnv("ORYON_AI_PROTOCOL", "");
    vi.stubEnv("ORYON_AI_BASE_URL", "https://api.anthropic.com/v1");
    vi.stubEnv("ORYON_AI_MODEL", "");

    const config = envAiConfig();
    expect(config.protocol).toBe("anthropic");
    expect(config.baseUrl).toBe("https://api.anthropic.com/v1");
  });

  it("sustituye modelos retirados de Gemini", () => {
    expect(upgradeGeminiModel("gemini", "gemini-2.5-flash")).toBe(
      "gemini-3.8-flash",
    );
    expect(upgradeGeminiModel("gemini", "gemini-3.8-flash")).toBe(
      "gemini-3.8-flash",
    );
    expect(upgradeGeminiModel("openai", "gemini-2.5-flash")).toBe(
      "gemini-2.5-flash",
    );
  });
});
