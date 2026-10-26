import { tickNow } from "@/lib/live/runtime";
import { getLiveDeployment } from "@/lib/persistence/live";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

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

  const deployment = await getLiveDeployment(id);
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true, deployment });
}
