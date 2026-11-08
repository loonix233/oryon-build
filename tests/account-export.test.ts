import { describe, expect, it } from "vitest";
import {
  buildAccountExport,
  type AccountExportSource,
} from "@/lib/account/export";

function sample(): AccountExportSource {
  return {
    id: "user_1",
    email: "person@example.com",
    name: "Persona",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    emailVerifiedAt: null,
    aiBaseUrl: "https://api.openai.com/v1",
    aiModel: "gpt-4.1-mini",
    aiApiKey: "super-secret-ai-key",
    strategies: [],
    deployments: [],
    aiProposals: [],
    copyFollows: [],
    mirrorLink: null,
    remoteBot: null,
    runnerInfo: null,
    runnerStrategies: [],
    telegram: {
      id: "tg_1",
      userId: "user_1",
      apiId: 123,
      apiHash: "super-secret-telegram-hash",
      phone: "+34600111222",
      status: "connected",
      username: "person",
      lastError: "",
      lastSeenAt: null,
      mode: "user",
      botId: "",
      botUsername: "",
      botReadsAll: false,
      botOffset: 0,
      signalRetentionDays: 7,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      autoExecuteEnabled: false,
      autoExecuteMinConfidence: 0.5,
      autoExecuteRiskPct: 1,
      autoExecuteMaxPositions: 3,
      autoExecuteAllowReal: false,
    },
    telegramSenders: [],
    telegramChannels: [],
    telegramChats: [],
    signals: [],
  } as unknown as AccountExportSource;
}

describe("exportación completa de la cuenta", () => {
  it("incluye las secciones nuevas", () => {
    const payload = buildAccountExport(sample());

    expect(payload.user.email).toBe("person@example.com");
    expect(payload.telegram?.phone).toBe("+34600111222");
    expect(payload).toHaveProperty("copyFollows");
    expect(payload).toHaveProperty("mirrorLink");
    expect(payload).toHaveProperty("runnerInfo");
    expect(payload).toHaveProperty("signals");
  });

  it("nunca incluye secretos", () => {
    const payload = buildAccountExport(sample());
    const serialized = JSON.stringify(payload);

    expect(serialized).not.toContain("super-secret-ai-key");
    expect(serialized).not.toContain("super-secret-telegram-hash");
    expect(payload.user).not.toHaveProperty("passwordHash");
    expect(payload.user).not.toHaveProperty("aiApiKey");
    expect(payload.telegram).not.toHaveProperty("apiHash");
  });

  it("indica qué se ha redactado", () => {
    const payload = buildAccountExport(sample());

    expect(payload.user.aiApiKeyConfigured).toBe(true);
    expect(payload.telegram?.apiHashConfigured).toBe(true);
    expect(payload.redactedFields).toContain("aiApiKey");
    expect(payload.redactedFields).toContain("telegram.apiHash");
  });
});
