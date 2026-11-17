import releasesFile from "../../../public/downloads/releases.json";

/**
 * Instaladores publicados por nosotros, sin GitHub.
 *
 * `scripts/desktop-release.mjs` sube el .exe a Vercel Blob, reescribe
 * `public/downloads/releases.json` y `public/downloads/latest.yml` (el que lee
 * electron-updater) y deja la página de descarga lista para el siguiente
 * despliegue.
 */
export interface DesktopRelease {
  version: string;
  installerUrl: string;
  sizeBytes: number;
  sha512: string | null;
}

export interface DesktopReleaseNote {
  version: string;
  name: string;
  publishedAt: string;
  body: string;
  installerUrl: string;
  sizeBytes: number;
  sha512: string | null;
  isLatest: boolean;
}

interface ReleaseFileEntry {
  version?: string;
  releasedAt?: string;
  installerUrl?: string;
  sizeBytes?: number;
  sha512?: string;
  notes?: string[];
}

interface ReleaseFile {
  releases?: ReleaseFileEntry[];
}

const SOURCE = (releasesFile as ReleaseFile).releases ?? [];

/**
 * La app de escritorio incluye un snapshot de este JSON, así que puede quedar
 * una versión por detrás. Se consulta primero la lista publicada (la misma que
 * ve la web) y, si no hay red, se usa el snapshot empaquetado.
 */
const LIVE_URL =
  process.env.ORYON_DESKTOP_RELEASES_URL?.trim() ||
  "https://oryon-six.vercel.app/downloads/releases.json";

let liveCache: { at: number; releases: ReleaseFileEntry[] } | null = null;
const LIVE_TTL_MS = 5 * 60_000;

async function liveReleases(): Promise<ReleaseFileEntry[]> {
  // En tests se usa siempre el snapshot: nada de red ni resultados variables.
  if (process.env.NODE_ENV === "test") return [];
  const now = Date.now();
  if (liveCache && now - liveCache.at < LIVE_TTL_MS) {
    return liveCache.releases;
  }
  try {
    const response = await fetch(LIVE_URL, {
      signal: AbortSignal.timeout(3_000),
      headers: { accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as ReleaseFile;
    if (!Array.isArray(payload.releases) || payload.releases.length === 0) {
      return [];
    }
    liveCache = { at: now, releases: payload.releases };
    return payload.releases;
  } catch {
    return [];
  }
}

async function sourceReleases(): Promise<ReleaseFileEntry[]> {
  const live = await liveReleases();
  return live.length > 0 ? live : SOURCE;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toRelease(entry: ReleaseFileEntry): DesktopRelease | null {
  const version = text(entry.version).replace(/^v/i, "");
  const installerUrl = text(entry.installerUrl);
  if (!version || !installerUrl) return null;
  return {
    version,
    installerUrl,
    sizeBytes:
      typeof entry.sizeBytes === "number" && Number.isFinite(entry.sizeBytes)
        ? entry.sizeBytes
        : 0,
    sha512: text(entry.sha512) || null,
  };
}

export async function getLatestDesktopRelease(): Promise<DesktopRelease | null> {
  for (const entry of await sourceReleases()) {
    const release = toRelease(entry);
    if (release) return release;
  }
  return null;
}

export async function getDesktopReleaseHistory(): Promise<DesktopReleaseNote[]> {
  const releases: DesktopReleaseNote[] = [];
  for (const entry of await sourceReleases()) {
    const release = toRelease(entry);
    if (!release) continue;
    if (releases.some((item) => item.version === release.version)) continue;
    releases.push({
      ...release,
      name: `Oryon ${release.version}`,
      publishedAt: text(entry.releasedAt),
      body: (entry.notes ?? []).join("\n").trim(),
      isLatest: releases.length === 0,
    });
  }
  return releases;
}

/** Página pública de descargas: ya no hay enlaces a GitHub. */
export function desktopReleasesUrl(): string {
  return "/descargar";
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}
