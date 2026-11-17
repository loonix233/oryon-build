import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

/**
 * Un miembro aceptado abandona el equipo por su cuenta.
 *
 * Borra su plaza: deja de depender del titular para salir y el titular
 * recupera ese hueco para invitar a otra persona. El usuario vuelve a su
 * plan anterior en la siguiente consulta.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const id =
    typeof (body as { id?: unknown }).id === "string"
      ? String((body as { id: string }).id).trim()
      : "";

  if (!id) {
    return Response.json(
      { ok: false, error: "Falta la plaza." },
      { status: 400 },
    );
  }

  // `deleteMany` aplica la propiedad en la misma consulta: no se puede borrar
  // la plaza de otro equipo ni la del propio titular.
  const result = await prisma.teamMember.deleteMany({
    where: {
      id,
      userId: user.id,
      ownerId: { not: user.id },
      acceptedAt: { not: null },
    },
  });

  if (result.count === 0) {
    return Response.json(
      { ok: false, error: "No formas parte de ese equipo." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true });
}
