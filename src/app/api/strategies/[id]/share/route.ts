import {
  getApiUser,
  getVerifiedApiUser,
  unauthorizedResponse,
} from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { appOrigin } from "@/lib/email/mailer";
import { ensurePublicLibrarySchema } from "@/lib/library/schema";
import {
  getPublicationState,
  publishStrategy,
  unpublishStrategy,
} from "@/lib/library/publish";
import { limitUserAction } from "@/lib/rate-limit";
import { hashShareToken, newShareToken } from "@/lib/strategy/share";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function latestVersionId(
  userId: string,
  strategyId: string,
): Promise<string | null> {
  const version = await prisma.strategyVersion.findFirst({
    where: { strategyId, strategy: { userId } },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  return version?.id ?? null;
}

/** Estado de publicación de una versión (para el panel de la biblioteca). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensurePublicLibrarySchema();
  const { id } = await params;
  const requested = new URL(request.url).searchParams.get("versionId") ?? "";
  const versionId = requested || (await latestVersionId(user.id, id));
  if (!versionId) {
    return Response.json(
      { ok: false, error: "La estrategia no tiene versiones." },
      { status: 404 },
    );
  }

  const share = await getPublicationState(user.id, id, versionId);
  if (!share) {
    return Response.json(
      { ok: false, error: "La versión no existe o no es tuya." },
      { status: 404 },
    );
  }

  return Response.json({
    ok: true,
    share,
    publicUrl: share.publicUrl
      ? `${appOrigin(request)}${share.publicUrl}`
      : null,
  });
}

/**
 * Crea o rota el enlace secreto, publica en la biblioteca o actualiza los
 * datos públicos. Publicar no revela el token secreto.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const limited = await limitUserAction(
    user.id,
    "strategy-share",
    20,
    60 * 60_000,
    "Has creado demasiados enlaces seguidos. Espera un rato.",
  );
  if (limited) return limited;

  await ensurePublicLibrarySchema();
  const { id } = await params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const payload = body as {
    versionId?: unknown;
    public?: unknown;
    title?: unknown;
    summary?: unknown;
    tags?: unknown;
  };

  const requestedVersion = text(payload.versionId);
  const versionId =
    requestedVersion || (await latestVersionId(user.id, id));
  if (!versionId) {
    return Response.json(
      { ok: false, error: "La estrategia no existe." },
      { status: 404 },
    );
  }

  if (payload.public === true) {
    const share = await publishStrategy(user.id, id, {
      versionId,
      title: text(payload.title),
      summary: text(payload.summary),
      tags: payload.tags,
    });
    if (!share?.publicUrl) {
      return Response.json(
        { ok: false, error: "No se pudo publicar la versión." },
        { status: 404 },
      );
    }
    return Response.json({
      ok: true,
      share,
      publicUrl: `${appOrigin(request)}${share.publicUrl}`,
      url: `${appOrigin(request)}${share.publicUrl}`,
    });
  }

  if (payload.public === false) {
    const unpublished = await unpublishStrategy(user.id, id, versionId);
    if (!unpublished) {
      return Response.json(
        { ok: false, error: "La versión no estaba publicada." },
        { status: 404 },
      );
    }
    const share = await getPublicationState(user.id, id, versionId);
    return Response.json({ ok: true, share });
  }

  // Comportamiento clásico: enlace secreto de solo lectura.
  const strategy = await prisma.strategy.findFirst({
    where: { id, userId: user.id },
    select: { id: true, name: true },
  });
  if (!strategy) {
    return Response.json(
      { ok: false, error: "La estrategia ya no existe." },
      { status: 404 },
    );
  }

  const version = await prisma.strategyVersion.findFirst({
    where: { id: versionId, strategyId: strategy.id },
    select: { id: true, version: true },
  });
  if (!version) {
    return Response.json(
      { ok: false, error: "La versión ya no existe." },
      { status: 404 },
    );
  }

  const token = newShareToken();
  await prisma.strategyShare.upsert({
    where: { versionId: version.id },
    create: {
      versionId: version.id,
      tokenHash: hashShareToken(token),
    },
    update: {
      tokenHash: hashShareToken(token),
      createdAt: new Date(),
    },
  });

  return Response.json({
    ok: true,
    token,
    version: version.version,
    url: `${appOrigin(request)}/s/${token}`,
  });
}

/** Revoca el enlace de una versión (o de todas si no se indica versión). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensurePublicLibrarySchema();
  const { id } = await params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const requestedVersion = text((body as { versionId?: unknown }).versionId);

  const versions = await prisma.strategyVersion.findMany({
    where: {
      strategyId: id,
      strategy: { userId: user.id },
      ...(requestedVersion ? { id: requestedVersion } : {}),
    },
    select: { id: true },
  });

  if (versions.length === 0) {
    return Response.json(
      { ok: false, error: "La versión ya no existe." },
      { status: 404 },
    );
  }

  const result = await prisma.strategyShare.deleteMany({
    where: { versionId: { in: versions.map((version) => version.id) } },
  });

  return Response.json({ ok: true, revoked: result.count });
}
