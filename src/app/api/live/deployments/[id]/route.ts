import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  deleteLiveDeployment,
  getLiveDeployment,
} from "@/lib/persistence/live";
import {
  ensureRuntime,
  startDeployment,
  stopDeployment,
} from "@/lib/live/runtime";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureRuntime();
  const { id } = await params;
  const deployment = await getLiveDeployment(user.id, id);
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true, deployment });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as { action?: unknown; closePosition?: unknown };

  const owned = await getLiveDeployment(user.id, id);
  if (!owned) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  try {
    if (payload.action === "start") {
      await startDeployment(id);
    } else if (payload.action === "stop") {
      await stopDeployment(id, {
        closePosition: payload.closePosition === true,
      });
    } else {
      return Response.json(
        { ok: false, error: "Acción no reconocida." },
        { status: 400 },
      );
    }
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo cambiar el estado.",
      },
      { status: 400 },
    );
  }

  const deployment = await getLiveDeployment(user.id, id);
  return Response.json({ ok: true, deployment });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const result = await deleteLiveDeployment(user.id, id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
