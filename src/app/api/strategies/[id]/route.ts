import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { deleteStrategy } from "@/lib/persistence/mutations";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as
    | { name?: unknown }
    | null;
  const name =
    typeof body?.name === "string"
      ? body.name.trim().replace(/\s+/g, " ").slice(0, 80)
      : "";
  if (!name) {
    return Response.json(
      { ok: false, error: "El nombre no puede estar vacío." },
      { status: 422 },
    );
  }

  const strategy = await prisma.strategy.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!strategy) {
    return Response.json(
      { ok: false, error: "La estrategia no existe." },
      { status: 404 },
    );
  }

  await prisma.strategy.updateMany({
    where: { id, userId: user.id },
    data: { name },
  });

  // La última versión lleva el nombre en su definición: así el EA exportado y
  // el laboratorio muestran el nombre nuevo.
  const latest = await prisma.strategyVersion.findFirst({
    where: { strategyId: id },
    orderBy: { version: "desc" },
    select: { id: true, definition: true },
  });
  if (latest) {
    const definition =
      latest.definition && typeof latest.definition === "object"
        ? (latest.definition as Record<string, unknown>)
        : {};
    await prisma.strategyVersion.updateMany({
      where: { id: latest.id, strategy: { userId: user.id } },
      data: { definition: { ...definition, name } },
    });
  }

  return Response.json({ ok: true, name });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const result = await deleteStrategy(user.id, id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
