import { afterEach, describe, expect, it } from "vitest";
import { isCronRequest } from "@/lib/security/cron";

const ORIGINAL = {
  oryon: process.env.ORYON_CRON_SECRET,
  cron: process.env.CRON_SECRET,
};

function request(headers: Record<string, string>): Request {
  return new Request("https://example.test/api/monitors/run", {
    method: "POST",
    headers,
  });
}

afterEach(() => {
  process.env.ORYON_CRON_SECRET = ORIGINAL.oryon;
  process.env.CRON_SECRET = ORIGINAL.cron;
  if (ORIGINAL.oryon === undefined) delete process.env.ORYON_CRON_SECRET;
  if (ORIGINAL.cron === undefined) delete process.env.CRON_SECRET;
});

describe("autorización de cron", () => {
  it("acepta ORYON_CRON_SECRET y CRON_SECRET", () => {
    process.env.ORYON_CRON_SECRET = "secreto-github";
    process.env.CRON_SECRET = "secreto-vercel";

    expect(
      isCronRequest(request({ authorization: "Bearer secreto-github" })),
    ).toBe(true);
    expect(
      isCronRequest(request({ authorization: "Bearer secreto-vercel" })),
    ).toBe(true);
    expect(
      isCronRequest(request({ "x-oryon-cron": "secreto-vercel" })),
    ).toBe(true);
  });

  it("rechaza un token vacío o distinto", () => {
    process.env.ORYON_CRON_SECRET = "secreto";
    delete process.env.CRON_SECRET;

    expect(isCronRequest(request({}))).toBe(false);
    expect(
      isCronRequest(request({ authorization: "Bearer otro" })),
    ).toBe(false);
    expect(
      isCronRequest(request({ authorization: "Bearer secreto-extra" })),
    ).toBe(false);
  });

  it("no acepta nada si no hay secreto configurado", () => {
    delete process.env.ORYON_CRON_SECRET;
    delete process.env.CRON_SECRET;

    expect(
      isCronRequest(request({ authorization: "Bearer cualquiera" })),
    ).toBe(false);
  });
});
