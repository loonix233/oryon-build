import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  formatSize,
  getDesktopReleaseHistory,
  getLatestDesktopRelease,
} from "@/lib/desktop/download";

const downloads = path.join(process.cwd(), "public", "downloads");
const releasesFile = JSON.parse(
  fs.readFileSync(path.join(downloads, "releases.json"), "utf8"),
) as { releases: Array<Record<string, unknown>> };
const latestYml = fs.readFileSync(
  path.join(downloads, "latest.yml"),
  "utf8",
);

describe("descarga del escritorio", () => {
  it("publica el instalador desde nuestro almacenamiento, no desde el repositorio de código", async () => {
    const release = await getLatestDesktopRelease();

    expect(release).not.toBeNull();
    expect(release?.installerUrl).toMatch(/^https:\/\//);
    expect(release?.installerUrl.endsWith(".exe")).toBe(true);
    expect(release?.installerUrl).not.toContain("github.com/loonix233/oryon-build");
    expect(release?.sha512).toBeTruthy();
    expect(release?.sizeBytes).toBeGreaterThan(0);
  });

  it("latest.yml apunta al mismo instalador que la página", async () => {
    const release = await getLatestDesktopRelease();
    const ymlPath = latestYml.match(/^path:\s*(.+)$/m)?.[1]?.trim();
    const ymlSha = latestYml.match(/^\s+sha512:\s*(.+)$/m)?.[1]?.trim();

    expect(ymlPath).toBe(release?.installerUrl);
    expect(ymlSha).toBe(release?.sha512);
    expect(latestYml).toContain(`version: ${release?.version}`);
  });

  it("mantiene el historial sin duplicados y marcando la última", async () => {
    const latest = await getLatestDesktopRelease();
    const history = await getDesktopReleaseHistory();

    expect(history.length).toBeGreaterThan(0);
    expect(history[0].version).toBe(latest?.version);
    expect(history[0].isLatest).toBe(true);
    expect(new Set(history.map((item) => item.version)).size).toBe(
      history.length,
    );
  });

  it("todas las versiones publicadas tienen descarga propia", () => {
    for (const entry of releasesFile.releases) {
      expect(String(entry.installerUrl)).toMatch(/^https:\/\//);
      expect(String(entry.installerUrl)).not.toContain(
        "github.com/loonix233/oryon-build",
      );
      expect(typeof entry.sizeBytes).toBe("number");
      expect(String(entry.sha512)).not.toHaveLength(0);
    }
  });

  it("formatea tamaños en MB", () => {
    expect(formatSize(0)).toBe("");
    expect(formatSize(123456789)).toBe("117.7 MB");
  });
});
