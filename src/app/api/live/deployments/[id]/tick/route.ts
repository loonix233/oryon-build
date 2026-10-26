import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { tickNow } from "@/lib/live/runtime";
import { getLiveDeployment } from "@/lib/persistence/live";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  const owned = await getLiveDeployment(user.id, id);
  if (!owned) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  try {
    await tickNow(id);
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo ejecutar el ciclo.",
      },
      { status: 400 },
    );
  }

  const deployment = await getLiveDeployment(user.id, id);
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true, deployment });
}
