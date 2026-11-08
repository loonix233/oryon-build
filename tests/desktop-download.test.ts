import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatSize,
  getLatestDesktopRelease,
  parseLatestYml,
} from "@/lib/desktop/download";

const LATEST = `version: 1.2.3
files:
  - url: Oryon-Setup-1.2.3.exe
    sha512: abc123==
    size: 123456789
path: Oryon-Setup-1.2.3.exe
sha512: abc123==
releaseDate: '2026-01-01T00:00:00.000Z'
`;

describe("descarga del escritorio", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("parsea el latest.yml de electron-builder", () => {
    expect(parseLatestYml(LATEST)).toEqual({
      version: "1.2.3",
      path: "Oryon-Setup-1.2.3.exe",
      size: 123456789,
      sha512: "abc123==",
    });
  });

  it("rechaza un latest.yml sin versión o instalador", () => {
    expect(parseLatestYml("version: 1.0.0")).toBeNull();
  });

  it("formatea tamaños en MB", () => {
    expect(formatSize(0)).toBe("");
    expect(formatSize(123456789)).toBe("117.7 MB");
  });

  it("usa la URL directa si está configurada", async () => {
    vi.stubEnv(
      "ORYON_DESKTOP_DOWNLOAD_URL",
      "https://cdn.example/Oryon-Setup.exe",
    );
    vi.stubEnv("ORYON_DESKTOP_VERSION", "9.9.9");

    const release = await getLatestDesktopRelease();

    expect(release).toEqual({
      version: "9.9.9",
      installerUrl: "https://cdn.example/Oryon-Setup.exe",
      sizeBytes: 0,
      sha512: null,
      source: "direct",
    });
  });

  it("construye la URL del instalador desde latest.yml", async () => {
    vi.stubEnv(
      "ORYON_DESKTOP_DOWNLOAD_BASE",
      "https://cdn.example/releases/latest/download",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(LATEST, { status: 200 })),
    );

    const release = await getLatestDesktopRelease();

    expect(release?.version).toBe("1.2.3");
    expect(release?.installerUrl).toBe(
      "https://cdn.example/releases/latest/download/Oryon-Setup-1.2.3.exe",
    );
    expect(release?.sizeBytes).toBe(123456789);
  });
});
