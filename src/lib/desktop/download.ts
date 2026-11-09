import { logWarn } from "@/lib/observability/logger";

/**
 * Resuelve el instalador de escritorio publicado.
 *
 * La fuente por defecto es el `latest.yml` del último GitHub Release, el mismo
 * archivo que usa electron-updater. Así, al publicar una versión nueva con
 * `npm run desktop:publish`, la web muestra automáticamente la versión y el
 * instalador nuevos: no hay que editar código ni subir un archivo a mano.
 *
 * Si el instalador vive en otro sitio (Vercel Blob, S3, un CDN…), define
 * `ORYON_DESKTOP_DOWNLOAD_URL` con la URL directa. También puedes cambiar la
 * base con `ORYON_DESKTOP_DOWNLOAD_BASE`.
 */
export interface DesktopRelease {
  version: string;
  installerUrl: string;
  sizeBytes: number;
  sha512: string | null;
  source: "latest-yml" | "direct";
}

function clean(value: string | undefined): string {
  return value?.trim().replace(/^["']|["']$/g, "") ?? "";
}

export function parseLatestYml(text: string): {
  version: string;
  path: string;
  size: number;
  sha512: string | null;
} | null {
  const version = clean(text.match(/^version:\s*(.+)$/m)?.[1]);
  const path = clean(text.match(/^path:\s*(.+)$/m)?.[1]);
  const size = Number(text.match(/^\s+size:\s*(\d+)\s*$/m)?.[1] ?? 0);
  const sha512 = clean(text.match(/^\s+sha512:\s*(.+)$/m)?.[1]) || null;

  if (!version || !path) return null;

  return {
    version,
    path,
    size: Number.isFinite(size) ? size : 0,
    sha512,
  };
}

export function desktopReleasesUrl(): string {
  return (
    process.env.ORYON_DESKTOP_RELEASES_URL?.trim() ||
    "https://github.com/loonix233/oryon-build/releases"
  );
}

/**
 * Caché en memoria del último intento.
 *
 * La página de descarga se ve varias veces seguidas y GitHub puede tardar o
 * limitar peticiones. Guardamos también el fallo un rato para no encadenar
 * esperas de 6 s en cada visita, y así la página responde al instante con el
 * estado vacío en vez de parecer que está rota.
 */
const SUCCESS_TTL_MS = 5 * 60_000;
const FAILURE_TTL_MS = 60_000;

let memo: { at: number; release: DesktopRelease | null } | null = null;

async function fetchLatestYml(base: string): Promise<DesktopRelease | null> {
  const response = await fetch(`${base}/latest.yml`, {
    cache: "no-store",
    headers: { accept: "text/yaml, text/plain, */*" },
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) return null;

  const parsed = parseLatestYml(await response.text());
  if (!parsed) return null;

  return {
    version: parsed.version,
    installerUrl: `${base}/${encodeURIComponent(parsed.path)}`,
    sizeBytes: parsed.size,
    sha512: parsed.sha512,
    source: "latest-yml",
  };
}

export async function getLatestDesktopRelease(): Promise<DesktopRelease | null> {
  const direct = process.env.ORYON_DESKTOP_DOWNLOAD_URL?.trim();
  if (direct) {
    return {
      version: process.env.ORYON_DESKTOP_VERSION?.trim() || "última",
      installerUrl: direct,
      sizeBytes: 0,
      sha512: null,
      source: "direct",
    };
  }

  const now = Date.now();
  if (memo) {
    const ttl = memo.release ? SUCCESS_TTL_MS : FAILURE_TTL_MS;
    if (now - memo.at < ttl) return memo.release;
  }

  const base = (
    process.env.ORYON_DESKTOP_DOWNLOAD_BASE?.trim() ||
    "https://github.com/loonix233/oryon-build/releases/latest/download"
  ).replace(/\/$/, "");

  try {
    const release = await fetchLatestYml(base);
    memo = { at: Date.now(), release };
    return release;
  } catch (error) {
    // Sin release, sin red o GitHub caído: la página muestra el estado vacío.
    // Es un aviso, no un error de la app; no debe ensuciar los errores.
    logWarn("desktop/download-latest", {
      base,
      message: error instanceof Error ? error.message : String(error),
    });
    memo = { at: Date.now(), release: null };
    return null;
  }
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export interface DesktopReleaseNote {
  version: string;
  name: string;
  publishedAt: string;
  body: string;
  htmlUrl: string;
  installerUrl: string;
  sizeBytes: number;
  isLatest: boolean;
}

const HISTORY_TTL_MS = 10 * 60_000;

let historyMemo: { at: number; releases: DesktopReleaseNote[] } | null = null;

function releasesApiUrl(): string {
  return (
    process.env.ORYON_DESKTOP_RELEASES_API?.trim() ||
    "https://api.github.com/repos/loonix233/oryon-build/releases?per_page=12"
  );
}

/**
 * Historial de releases de GitHub. Es opcional: si la API falla, la página
 * sigue mostrando la última versión de `latest.yml` y el enlace a releases.
 */
export async function getDesktopReleaseHistory(): Promise<DesktopReleaseNote[]> {
  const now = Date.now();
  if (historyMemo && now - historyMemo.at < HISTORY_TTL_MS) {
    return historyMemo.releases;
  }

  try {
    const response = await fetch(releasesApiUrl(), {
      cache: "no-store",
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "Oryon-Desktop-Download",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      historyMemo = { at: Date.now(), releases: [] };
      return [];
    }

    const payload = (await response.json().catch(() => null)) as unknown;
    if (!Array.isArray(payload)) {
      historyMemo = { at: Date.now(), releases: [] };
      return [];
    }

    const releases: DesktopReleaseNote[] = [];
    for (const item of payload) {
      if (!item || typeof item !== "object") continue;
      const release = item as Record<string, unknown>;
      const version = clean(
        typeof release.tag_name === "string" ? release.tag_name : "",
      ).replace(/^v/i, "");
      if (!version) continue;
      if (releases.some((entry) => entry.version === version)) continue;

      const assets = Array.isArray(release.assets)
        ? (release.assets as Array<Record<string, unknown>>)
        : [];
      const installer = assets.find((asset) => {
        const name = typeof asset.name === "string" ? asset.name : "";
        return name.toLowerCase().endsWith(".exe");
      });

      releases.push({
        version,
        name:
          typeof release.name === "string" && release.name.trim()
            ? release.name.trim()
            : `Oryon ${version}`,
        publishedAt:
          typeof release.published_at === "string"
            ? release.published_at
            : new Date().toISOString(),
        body:
          typeof release.body === "string"
            ? release.body.trim().slice(0, 4_000)
            : "",
        htmlUrl:
          typeof release.html_url === "string" ? release.html_url : "",
        installerUrl:
          installer && typeof installer.browser_download_url === "string"
            ? installer.browser_download_url
            : "",
        sizeBytes:
          installer && typeof installer.size === "number"
            ? installer.size
            : 0,
        isLatest: releases.length === 0,
      });
    }

    historyMemo = { at: Date.now(), releases };
    return releases;
  } catch (error) {
    logWarn("desktop/download-history", {
      message: error instanceof Error ? error.message : String(error),
    });
    historyMemo = { at: Date.now(), releases: [] };
    return [];
  }
}
