import { prisma } from "@/lib/db";

/** Plazas del plan Equipo: el titular más dos invitados. */
export const TEAM_SEATS = 3;
export const TEAM_INVITES = TEAM_SEATS - 1;

export interface TeamSeat {
  id: string;
  email: string;
  acceptedAt: Date | null;
  userId: string | null;
}

export async function listTeamSeats(ownerId: string): Promise<TeamSeat[]> {
  const members = await prisma.teamMember.findMany({
    where: { ownerId },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, acceptedAt: true, userId: true },
  });
  return members;
}

export function seatsUsed(members: TeamSeat[]): number {
  return 1 + members.length;
}

/**
 * Invitaciones del titular: Equipo incluye dos; Ultimate, una.
 * El total de cuentas es invitaciones + 1.
 */
export function inviteLimit(planId: string): number {
  return planId === "ultimate" ? 1 : TEAM_INVITES;
}
