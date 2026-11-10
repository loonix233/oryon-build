import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  deletePriceAlert,
  updatePriceAlert,
} from "@/lib/alerts/price-alerts";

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

  const payload = (body ?? {}) as { status?: unknown };
  const status =
    payload.status === "paused"
      ? "paused"
      : payload.status === "active"
        ? "active"
        : null;

  if (!status) {
    return Response.json(
      { ok: false, error: "Estado no válido." },
      { status: 422 },
    );
  }

  const alert = await updatePriceAlert(user.id, id, { status });
  if (!alert) {
    return Response.json(
      { ok: false, error: "La alerta no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true, alert });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const deleted = await deletePriceAlert(user.id, id);
  if (!deleted) {
    return Response.json(
      { ok: false, error: "La alerta no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true });
}
