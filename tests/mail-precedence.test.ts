import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveMailConfig } from "@/lib/email/settings";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("prioridad del correo saliente", () => {
  it("Resend con dominio propio manda sobre Gmail", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("ORYON_MAIL_FROM", "Oryon <no-reply@oryonai.es>");
    vi.stubEnv("GMAIL_USER", "personal@gmail.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "app-password");

    const config = await resolveMailConfig();
    expect(config.provider).toBe("resend");
    expect(config.from).toBe("Oryon <no-reply@oryonai.es>");
    expect(config.gmail).toBeUndefined();
  });

  it("sin dominio verificado sigue usando Gmail (no rompe los correos)", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("ORYON_MAIL_FROM", "Oryon <onboarding@resend.dev>");
    vi.stubEnv("GMAIL_USER", "personal@gmail.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "app-password");

    const config = await resolveMailConfig();
    expect(config.provider).toBe("gmail");
    expect(config.gmail?.user).toBe("personal@gmail.com");
  });

  it("sin Gmail, Resend entra aunque sea con el remitente de pruebas", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("ORYON_MAIL_FROM", "");

    const config = await resolveMailConfig();
    expect(config.provider).toBe("resend");
    expect(config.from).toContain("resend.dev");
  });
});
