import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/runner/device", () => ({
  DEFAULT_RUNNER_URL: "https://oryonai.es",
  dataDir: () => "C:/tmp/oryon-test",
  isPaired: vi.fn(),
  readRunnerCredentials: vi.fn(),
}));

import {
  isPaired,
  readRunnerCredentials,
} from "@/lib/runner/device";
import { resolveMailConfig } from "@/lib/email/settings";
import { sendEmail } from "@/lib/email/mailer";

const paired = vi.mocked(isPaired);
const credentials = vi.mocked(readRunnerCredentials);

beforeEach(() => {
  vi.stubEnv("ORYON_DESKTOP", "1");
  vi.stubEnv("GMAIL_USER", "personal@gmail.com");
  vi.stubEnv("GMAIL_APP_PASSWORD", "app-password");
  credentials.mockResolvedValue({
    url: "https://oryonai.es",
    token: "token-de-prueba-con-mas-de-24-caracteres",
  });
  paired.mockReturnValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  credentials.mockReset();
  paired.mockReset();
});

describe("correo de la app de escritorio", () => {
  it("sale por el servidor de Oryon aunque haya un Gmail guardado", async () => {
    const config = await resolveMailConfig();
    expect(config.provider).toBe("resend");
    expect(config.source).toBe("cloud");
    expect(config.from).toBe("Oryon");
    expect(config.gmail).toBeUndefined();
  });

  it("sin emparejar no se inventa un remitente: queda en el buzón local", async () => {
    paired.mockReturnValue(false);
    const config = await resolveMailConfig();
    expect(config.provider).toBe("none");
    expect(config.source).toBe("none");
  });

  it("envía el mensaje al relay con el token del PC, no por Gmail", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ ok: true, delivery: "resend" }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const delivery = await sendEmail({
      to: "cliente@ejemplo.com",
      subject: "Aviso de Oryon",
      text: "Hola",
      html: "<p>Hola</p>",
      replyTo: "cliente@ejemplo.com",
    });

    expect(delivery).toBe("resend");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://oryonai.es/api/mail/relay");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer token-de-prueba-con-mas-de-24-caracteres",
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      to: "cliente@ejemplo.com",
      subject: "Aviso de Oryon",
      replyTo: "cliente@ejemplo.com",
    });
  });

  it("propaga el error del servidor de correo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({ error: "Correo no configurado en el servidor." }),
      })),
    );

    await expect(
      sendEmail({
        to: "cliente@ejemplo.com",
        subject: "Aviso",
        text: "Hola",
        html: "<p>Hola</p>",
      }),
    ).rejects.toThrow("Correo no configurado en el servidor.");
  });
});
