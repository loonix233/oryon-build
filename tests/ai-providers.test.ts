import { describe, expect, it } from "vitest";
import {
  buildChatBody,
  chatEndpoint,
  chatHeaders,
  extractResponseText,
  modelsEndpoint,
  normalizeProtocol,
} from "@/lib/ai/providers";

describe("protocolos de IA", () => {
  it("normaliza protocolos desconocidos a OpenAI", () => {
    expect(normalizeProtocol("anthropic")).toBe("anthropic");
    expect(normalizeProtocol("gemini")).toBe("gemini");
    expect(normalizeProtocol("otro")).toBe("openai");
    expect(normalizeProtocol(undefined)).toBe("openai");
  });

  it("construye el endpoint de cada dialecto", () => {
    expect(chatEndpoint("openai", "https://api.openai.com/v1/", "gpt-4o")).toBe(
      "https://api.openai.com/v1/chat/completions",
    );
    expect(
      chatEndpoint("anthropic", "https://api.anthropic.com/v1", "claude"),
    ).toBe("https://api.anthropic.com/v1/messages");
    expect(
      chatEndpoint(
        "gemini",
        "https://generativelanguage.googleapis.com/v1beta",
        "gemini-2.5-flash",
      ),
    ).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    );
  });

  it("acepta endpoints completos pegados por el usuario", () => {
    expect(
      chatEndpoint(
        "openai",
        "https://gateway.example/v1/chat/completions",
        "m",
      ),
    ).toBe("https://gateway.example/v1/chat/completions");
    expect(
      modelsEndpoint("openai", "https://gateway.example/v1/chat/completions"),
    ).toBe("https://gateway.example/v1/models");
  });

  it("usa las cabeceras de autenticación de cada proveedor", () => {
    expect(chatHeaders("openai", "sk-1")).toMatchObject({
      Authorization: "Bearer sk-1",
    });
    expect(chatHeaders("anthropic", "sk-ant")).toMatchObject({
      "x-api-key": "sk-ant",
      "anthropic-version": "2023-06-01",
    });
    expect(chatHeaders("gemini", "AIza")).toMatchObject({
      "x-goog-api-key": "AIza",
    });
  });

  it("traduce el cuerpo de chat a cada dialecto", () => {
    const openai = buildChatBody({
      protocol: "openai",
      model: "gpt-4o-mini",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(openai.messages).toEqual([
      { role: "system", content: "sistema" },
      { role: "user", content: "usuario" },
    ]);

    const anthropic = buildChatBody({
      protocol: "anthropic",
      model: "claude",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(anthropic.system).toBe("sistema");
    expect(anthropic.messages).toEqual([
      { role: "user", content: [{ type: "text", text: "usuario" }] },
    ]);

    const gemini = buildChatBody({
      protocol: "gemini",
      model: "gemini-3.5-flash",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(gemini.systemInstruction).toEqual({
      parts: [{ text: "sistema" }],
    });
    expect(gemini.contents).toEqual([
      { role: "user", parts: [{ text: "usuario" }] },
    ]);
    expect(gemini.generationConfig).toEqual({
      temperature: 0.2,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 0 },
    });

    // 2.5 Flash también piensa por defecto: se le corta igual que a 3.x.
    const flash = buildChatBody({
      protocol: "gemini",
      model: "gemini-2.5-flash",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(flash.generationConfig).toMatchObject({
      thinkingConfig: { thinkingBudget: 0 },
    });

    // 2.5 Pro no permite desactivar el pensamiento: se deja en el mínimo.
    const pro = buildChatBody({
      protocol: "gemini",
      model: "gemini-2.5-pro",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(pro.generationConfig).toMatchObject({
      thinkingConfig: { thinkingBudget: 128 },
    });

    // Los "-lite" no aceptan thinkingConfig: la petición daría 400.
    const lite = buildChatBody({
      protocol: "gemini",
      model: "gemini-3.5-flash-lite",
      system: "sistema",
      user: "usuario",
      temperature: 0.2,
    });
    expect(lite.generationConfig).not.toHaveProperty("thinkingConfig");
  });

  it("adjunta imágenes con el formato de cada proveedor", () => {
    const image = "data:image/png;base64,AAAA";
    const openai = buildChatBody({
      protocol: "openai",
      model: "m",
      system: "s",
      user: "u",
      temperature: 0,
      imageDataUrl: image,
    });
    expect(openai.messages).toEqual([
      { role: "system", content: "s" },
      {
        role: "user",
        content: [
          { type: "text", text: "u" },
          { type: "image_url", image_url: { url: image } },
        ],
      },
    ]);

    const anthropic = buildChatBody({
      protocol: "anthropic",
      model: "m",
      system: "s",
      user: "u",
      temperature: 0,
      imageDataUrl: image,
    });
    expect(anthropic.messages).toEqual([
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/png", data: "AAAA" },
          },
          { type: "text", text: "u" },
        ],
      },
    ]);

    const gemini = buildChatBody({
      protocol: "gemini",
      model: "m",
      system: "s",
      user: "u",
      temperature: 0,
      imageDataUrl: image,
    });
    expect(gemini.contents).toEqual([
      {
        role: "user",
        parts: [
          { inline_data: { mime_type: "image/png", data: "AAAA" } },
          { text: "u" },
        ],
      },
    ]);
  });

  it("extrae el texto de las tres respuestas", () => {
    expect(
      extractResponseText("openai", {
        choices: [{ message: { content: "hola" } }],
      }),
    ).toBe("hola");
    expect(
      extractResponseText("anthropic", {
        content: [
          { type: "text", text: "ho" },
          { type: "text", text: "la" },
        ],
      }),
    ).toBe("hola");
    expect(
      extractResponseText("gemini", {
        candidates: [{ content: { parts: [{ text: "ho" }, { text: "la" }] } }],
      }),
    ).toBe("hola");
  });
});
