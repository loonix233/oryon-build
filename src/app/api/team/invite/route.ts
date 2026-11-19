import { randomBytes } from "node:crypto";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { prisma } from "@/lib/db";
import { appOrigin } from "@/lib/email/mailer";
import { isEmail } from "@/lib/email/settings";
import { inviteLimit, listTeamSeats } from "@/lib/team/seats";

/** Crea una invitación de Equipo. Solo el titular con plan Equipo. */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const effective = await getEffectivePlan(user.id);
  if (
    (effective.planId !== "team" && effective.planId !== "ultimate") ||
    effective.managedByTeam
  ) {
    return Response.json(
      { ok: false, error: "Solo el titular del plan Equipo puede invitar." },
      { status: 403 },
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const email =
    typeof (body as { email?: unknown }).email === "string"
      ? String((body as { email: string }).email).trim().toLowerCase()
      : "";

  if (!isEmail(email)) {
    return Response.json(
      { ok: false, error: "Escribe un correo válido." },
      { status: 400 },
    );
  }
  if (email === user.email.toLowerCase()) {
    return Response.json(
      { ok: false, error: "Ese es tu propio correo." },
      { status: 400 },
    );
  }

  const seats = await listTeamSeats(user.id);
  if (seats.length >= inviteLimit(effective.planId)) {
    return Response.json(
      {
        ok: false,
        error: "Ya has usado todas las plazas de tu plan.",
      },
      { status: 409 },
    );
  }
  if (seats.some((seat) => seat.email.toLowerCase() === email)) {
    return Response.json(
      { ok: false, error: "Ese correo ya tiene una invitación." },
      { status: 409 },
    );
  }

  const token = randomBytes(24).toString("base64url");
  const member = await prisma.teamMember.create({
    data: { ownerId: user.id, email, token },
    select: { id: true, email: true },
  });

  return Response.json({
    ok: true,
    member,
    url: `${appOrigin(request)}/equipo/invitar/${token}`,
  });
}

/** Elimina una plaza (invitación o miembro). Solo el titular. */
export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) {
    return Response.json(
      { ok: false, error: "Falta la plaza." },
      { status: 400 },
    );
  }

  const member = await prisma.teamMember.findFirst({
    where: { id, ownerId: user.id },
    select: { id: true },
  });
  if (!member) {
    return Response.json(
      { ok: false, error: "Esa plaza no existe." },
      { status: 404 },
    );
  }

  await prisma.teamMember.delete({ where: { id: member.id } });
  return Response.json({ ok: true });
}
