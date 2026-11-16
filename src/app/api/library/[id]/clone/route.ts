import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { clonePublicStrategy } from "@/lib/library/publish";
import { getPublicStrategy } from "@/lib/library/strategies";
import { saveStrategy } from "@/lib/persistence/mutations";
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
  if (result.ok) {
    return Response.json(result, { status: 201 });
  }

  // La app de escritorio no tiene la estrategia pública en su SQLite: se
  // recupera de la web y se guarda en la biblioteca local.
  if (process.env.ORYON_DESKTOP_AUTOLOGIN === "true") {
    const remote = await getPublicStrategy(id);
    if (remote) {
      const saved = await saveStrategy(user.id, {
        definition: remote.strategy,
        name: `${remote.strategy.name} (clon)`.slice(0, 80),
        message: `Clonada de la biblioteca pública de ${remote.author.name}`,
      });

      if (saved.ok) {
        return Response.json(
          { ...saved, authorName: remote.author.name },
          { status: 201 },
        );
      }

      return Response.json(saved, { status: 422 });
    }
  }

  return Response.json(result, { status: 422 });
}
