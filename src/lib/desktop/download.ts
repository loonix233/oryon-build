import { logError } from "@/lib/observability/logger";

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

  const base = (
    process.env.ORYON_DESKTOP_DOWNLOAD_BASE?.trim() ||
    "https://github.com/loonix233/oryon-build/releases/latest/download"
  ).replace(/\/$/, "");

  try {
    const response = await fetch(`${base}/latest.yml`, {
      next: { revalidate: 300 },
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
  } catch (error) {
    // Sin release o sin red: la página muestra el estado vacío, no rompe.
    logError("desktop/download-latest", error);
    return null;
  }
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}
