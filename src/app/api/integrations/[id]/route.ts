import type { Prisma } from "@prisma/client";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { encryptSecret } from "@/lib/ai/secrets";
import { prisma } from "@/lib/db";
import { publicIntegration } from "@/lib/integrations/store";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }
  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const existing = await prisma.integration.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    return Response.json(
      { ok: false, error: "La conexión no existe." },
      { status: 404 },
    );
  }

  const data: Prisma.IntegrationUpdateInput = {};
  if (typeof payload.enabled === "boolean") data.enabled = payload.enabled;
  if (
    payload.config &&
    typeof payload.config === "object" &&
    !Array.isArray(payload.config)
  ) {
    data.config = payload.config as Prisma.InputJsonValue;
  }
  if (typeof payload.secret === "string" && payload.secret.trim()) {
    data.secretEncrypted = encryptSecret(payload.secret);
    data.status = "configured";
    data.lastError = "";
  }

  const updated = await prisma.integration.updateMany({
    where: { id, userId: user.id },
    data,
  });
  if (updated.count === 0) {
    return Response.json(
      { ok: false, error: "La conexión no existe." },
      { status: 404 },
    );
  }

  const row = await prisma.integration.findFirst({
    where: { id, userId: user.id },
  });
  if (!row) {
    return Response.json(
      { ok: false, error: "La conexión no existe." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true, integration: publicIntegration(row) });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();
  const { id } = await context.params;
  const deleted = await prisma.integration.deleteMany({
    where: { id, userId: user.id },
  });
  return deleted.count > 0
    ? Response.json({ ok: true })
    : Response.json(
        { ok: false, error: "La conexión no existe." },
        { status: 404 },
      );
}
