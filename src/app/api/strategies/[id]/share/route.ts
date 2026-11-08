import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { appOrigin } from "@/lib/email/mailer";
import { limitUserAction } from "@/lib/rate-limit";
import { newShareToken, hashShareToken } from "@/lib/strategy/share";

/**
 * Crea o rota el enlace público de una versión concreta. El token solo se
 * devuelve una vez; si se pierde, se vuelve a generar y el anterior deja de
 * funcionar.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "strategy-share",
    20,
    60 * 60_000,
    "Has creado demasiados enlaces seguidos. Espera un rato.",
  );
  if (limited) return limited;

  const { id } = await params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const requestedVersion =
    typeof (body as { versionId?: unknown }).versionId === "string"
      ? ((body as { versionId: string }).versionId ?? "")
      : "";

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
    where: requestedVersion
      ? { id: requestedVersion, strategyId: strategy.id }
      : { strategyId: strategy.id },
    orderBy: { version: "desc" },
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

  const { id } = await params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const requestedVersion =
    typeof (body as { versionId?: unknown }).versionId === "string"
      ? ((body as { versionId: string }).versionId ?? "")
      : "";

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
