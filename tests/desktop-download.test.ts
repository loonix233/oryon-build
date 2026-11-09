import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatSize,
  getDesktopReleaseHistory,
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

  it("parsea el historial de releases de GitHub", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              {
                tag_name: "v1.2.3",
                name: "Oryon 1.2.3",
                published_at: "2026-01-02T00:00:00.000Z",
                body: "  notas de la versión  ",
                html_url: "https://github.com/loonix233/oryon-build/releases/tag/v1.2.3",
                assets: [
                  {
                    name: "Oryon-Setup-1.2.3.exe",
                    browser_download_url:
                      "https://github.com/loonix233/oryon-build/releases/download/v1.2.3/Oryon-Setup-1.2.3.exe",
                    size: 123456789,
                  },
                ],
              },
              {
                tag_name: "v1.2.2",
                name: "",
                published_at: "2026-01-01T00:00:00.000Z",
                body: "",
                html_url:
                  "https://github.com/loonix233/oryon-build/releases/tag/v1.2.2",
                assets: [],
              },
            ]),
            { status: 200 },
          ),
      ),
    );

    const history = await getDesktopReleaseHistory();

    expect(history).toHaveLength(2);
    expect(history[0]).toMatchObject({
      version: "1.2.3",
      name: "Oryon 1.2.3",
      body: "notas de la versión",
      sizeBytes: 123456789,
      isLatest: true,
    });
    expect(history[0].installerUrl).toContain("Oryon-Setup-1.2.3.exe");
    expect(history[1]).toMatchObject({
      version: "1.2.2",
      name: "Oryon 1.2.2",
      installerUrl: "",
      isLatest: false,
    });
  });
});
