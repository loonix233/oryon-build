import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: { user: { findFirst: vi.fn() } },
}));
vi.mock("@/lib/auth/session", () => ({
  issueSession: vi.fn(async () => ({
    token: "token-de-prueba",
    expiresAt: new Date(Date.now() + 86_400_000),
  })),
  SESSION_COOKIE: "oryon_session",
  SESSION_COOKIE_OPTIONS: { httpOnly: true },
}));
vi.mock("@/lib/rate-limit", () => ({
  limitIpAction: vi.fn(async () => null),
}));

import { GET } from "@/app/api/auth/desktop/route";
import { prisma } from "@/lib/db";

const findFirst = vi.mocked(prisma.user.findFirst);
const TOKEN = "a".repeat(64);

afterEach(() => {
  vi.unstubAllEnvs();
  findFirst.mockReset();
});

function request(token = TOKEN, url = "http://127.0.0.1:5555/api/auth/desktop") {
  const target = new URL(url);
  target.searchParams.set("next", "/");
  if (token) target.searchParams.set("token", token);
  return new Request(target, { headers: { host: target.host } });
}

describe("acceso directo del escritorio", () => {
  it("con el segundo factor activo no crea sesión y pide el código", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "true");
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN_TOKEN", TOKEN);
    findFirst.mockResolvedValue({
      id: "user-1",
      twoFactorEnabledAt: new Date(),
    } as never);

    const response = await GET(request());
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "/login?manual=1&next=%2F",
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("sin segundo factor entra solo", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "true");
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN_TOKEN", TOKEN);
    findFirst.mockResolvedValue({
      id: "user-1",
      twoFactorEnabledAt: null,
    } as never);

    const response = await GET(request());
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/");
    expect(response.headers.get("set-cookie")).toContain("oryon_session=");
  });

  it("sin token válido manda al formulario en vez de rebotar", async () => {
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN", "true");
    vi.stubEnv("ORYON_DESKTOP_AUTOLOGIN_TOKEN", TOKEN);

    const response = await GET(request("b".repeat(64)));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "/login?manual=1&next=%2F",
    );
  });
});
