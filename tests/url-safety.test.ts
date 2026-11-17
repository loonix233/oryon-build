import { describe, expect, it } from "vitest";
import { assertSafeRemoteUrl } from "@/lib/security/url-safety";

describe("seguridad de URLs salientes", () => {
  it("rechaza loopback y rangos privados en la web", async () => {
    await expect(assertSafeRemoteUrl("http://127.0.0.1:11434")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://10.0.0.8")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://192.168.1.10")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://172.16.0.5")).rejects.toThrow();
  });

  it("rechaza metadatos y hosts internos", async () => {
    await expect(assertSafeRemoteUrl("http://169.254.169.254/latest")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://metadata.google.internal")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://localhost:3000")).rejects.toThrow();
  });

  it("permite loopback solo cuando se habilita para escritorio/desarrollo", async () => {
    await expect(
      assertSafeRemoteUrl("http://127.0.0.1:11434/v1", { allowLocal: true }),
    ).resolves.toBeInstanceOf(URL);
    await expect(
      assertSafeRemoteUrl("http://192.168.1.10:8080", { allowLocal: true }),
    ).resolves.toBeInstanceOf(URL);
  });

  it("permite IPs públicas y exige http(s)", async () => {
    await expect(
      assertSafeRemoteUrl("https://93.184.216.34/v1"),
    ).resolves.toBeInstanceOf(URL);
    await expect(assertSafeRemoteUrl("ftp://93.184.216.34")).rejects.toThrow();
    await expect(
      assertSafeRemoteUrl("https://user:pass@93.184.216.34"),
    ).rejects.toThrow();
  });

  it("rechaza IPv6 privadas", async () => {
    await expect(assertSafeRemoteUrl("http://[::1]:3000")).rejects.toThrow();
    await expect(assertSafeRemoteUrl("http://[fd00::1]")).rejects.toThrow();
  });
});
