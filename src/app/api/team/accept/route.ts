import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { prisma } from "@/lib/db";

/** Acepta una invitación de Equipo. El correo debe coincidir. */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const token =
    typeof (body as { token?: unknown }).token === "string"
      ? String((body as { token: string }).token).trim()
      : "";

  if (!token) {
    return Response.json(
      { ok: false, error: "Invitación no válida." },
      { status: 400 },
    );
  }

  const member = await prisma.teamMember.findUnique({
    where: { token },
    select: {
      id: true,
      email: true,
      acceptedAt: true,
      ownerId: true,
      owner: { select: { name: true, email: true } },
    },
  });

  if (!member) {
    return Response.json(
      { ok: false, error: "La invitación no existe o ha caducado." },
      { status: 404 },
    );
  }
  if (member.ownerId === user.id) {
    return Response.json(
      { ok: false, error: "La invitación es tuya." },
      { status: 400 },
    );
  }
  if (member.email.toLowerCase() !== user.email.toLowerCase()) {
    return Response.json(
      {
        ok: false,
        error: `Esta invitación es para ${member.email}. Entra con esa cuenta.`,
      },
      { status: 403 },
    );
  }
  if (member.acceptedAt) {
    return Response.json({ ok: true, already: true });
  }

  const effective = await getEffectivePlan(user.id);
  if (effective.planId !== "free") {
    return Response.json(
      {
        ok: false,
        error:
          "Ya tienes un plan propio. Cancélalo antes de unirte a un equipo.",
      },
      { status: 409 },
    );
  }

  // Una plaza por cuenta, aunque el equipo anterior haya perdido el plan: si
  // no, dos equipos activos a la vez dejarían el plan a merced de un findFirst.
  const alreadyMember = await prisma.teamMember.findFirst({
    where: {
      userId: user.id,
      acceptedAt: { not: null },
      NOT: { id: member.id },
    },
    select: { id: true },
  });
  if (alreadyMember) {
    return Response.json(
      {
        ok: false,
        error:
          "Ya perteneces a un equipo. Sal de él antes de aceptar otra invitación.",
      },
      { status: 409 },
    );
  }

  await prisma.teamMember.update({
    where: { id: member.id },
    data: { userId: user.id, acceptedAt: new Date() },
  });

  return Response.json({ ok: true });
}
