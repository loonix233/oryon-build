import { promises as fs } from "node:fs";
import path from "node:path";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

export const maxDuration = 60;

const BACKUP_PREFIX = "oryon-backup-";

function desktopDataDir(): string | null {
  if (process.env.ORYON_SINGLE_USER !== "true") return null;
  const value = process.env.ORYON_DATA_DIR?.trim();
  return value ? value : null;
}

function backupsDir(dataDir: string): string {
  return path.join(dataDir, "backups");
}

function databasePath(dataDir: string): string {
  return path.join(dataDir, "oryon.db");
}

function timestamp(): string {
  const iso = new Date().toISOString().replace(/[-:]/g, "");
  return `${iso.slice(0, 8)}-${iso.slice(9, 15)}`;
}

function safeName(name: string): boolean {
  return /^oryon-backup-[A-Za-z0-9._-]+\.db$/.test(name);
}

async function listBackups(dataDir: string) {
  const dir = backupsDir(dataDir);
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const rows = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".db")) continue;
    if (!entry.name.startsWith(BACKUP_PREFIX)) continue;
    try {
      const stat = await fs.stat(path.join(dir, entry.name));
      rows.push({
        name: entry.name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      });
    } catch {
      // Una copia borrada entre readdir y stat se ignora.
    }
  }
  rows.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return rows;
}

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const dataDir = desktopDataDir();
  if (!dataDir) {
    return Response.json(
      { ok: false, error: "Las copias solo están disponibles en la app de escritorio." },
      { status: 404 },
    );
  }

  const url = new URL(request.url);
  const download = url.searchParams.get("download");
  if (download) {
    if (!safeName(download)) {
      return Response.json(
        { ok: false, error: "Nombre de copia no válido." },
        { status: 400 },
      );
    }
    const file = path.join(backupsDir(dataDir), download);
    try {
      const bytes = await fs.readFile(file);
      return new Response(bytes, {
        headers: {
          "Content-Type": "application/vnd.sqlite3",
          "Content-Disposition": `attachment; filename="${download}"`,
          "Cache-Control": "no-store",
        },
      });
    } catch {
      return Response.json(
        { ok: false, error: "La copia no existe." },
        { status: 404 },
      );
    }
  }

  let currentSizeBytes = 0;
  try {
    currentSizeBytes = (await fs.stat(databasePath(dataDir))).size;
  } catch {
    // La base puede no existir todavía.
  }

  return Response.json({
    ok: true,
    backups: await listBackups(dataDir),
    currentSizeBytes,
  });
}

export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const dataDir = desktopDataDir();
  if (!dataDir) {
    return Response.json(
      { ok: false, error: "Las copias solo están disponibles en la app de escritorio." },
      { status: 404 },
    );
  }

  const dir = backupsDir(dataDir);
  await fs.mkdir(dir, { recursive: true });
  const name = `${BACKUP_PREFIX}${timestamp()}.db`;
  const target = path.join(dir, name);
  if (path.dirname(target) !== dir) {
    return Response.json(
      { ok: false, error: "Ruta de copia no válida." },
      { status: 400 },
    );
  }

  try {
    // VACUUM INTO produce una copia consistente sin parar el servidor.
    const sqlPath = target.replace(/\\/g, "/").replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${sqlPath}'`);
    const stat = await fs.stat(target);
    return Response.json({
      ok: true,
      backup: {
        name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `No se pudo crear la copia: ${error.message}`
            : "No se pudo crear la copia.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const dataDir = desktopDataDir();
  if (!dataDir) {
    return Response.json(
      { ok: false, error: "Las copias solo están disponibles en la app de escritorio." },
      { status: 404 },
    );
  }

  const name = new URL(request.url).searchParams.get("name") ?? "";
  if (!safeName(name)) {
    return Response.json(
      { ok: false, error: "Nombre de copia no válido." },
      { status: 400 },
    );
  }
  const file = path.join(backupsDir(dataDir), name);
  if (path.dirname(file) !== backupsDir(dataDir)) {
    return Response.json(
      { ok: false, error: "Ruta de copia no válida." },
      { status: 400 },
    );
  }

  try {
    await fs.unlink(file);
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { ok: false, error: "La copia no existe." },
      { status: 404 },
    );
  }
}
