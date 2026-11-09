import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { clonePublicStrategy } from "@/lib/library/publish";
import { limitUserAction } from "@/lib/rate-limit";

/** Clona una estrategia pública en la biblioteca privada del usuario. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "library-clone",
    20,
    60 * 60_000,
    "Has clonado demasiadas estrategias seguidas. Espera un rato.",
  );
  if (limited) return limited;

  const { id } = await params;
  const result = await clonePublicStrategy(id, user.id);
  return Response.json(result, { status: result.ok ? 201 : 422 });
}
