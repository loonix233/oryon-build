import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { MAX_PAGES, syncSignals, syncStatus } from "@/lib/copy/sync";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Refresca el catálogo desde MQL5. No descarga operaciones de nadie: solo las
 * estadísticas públicas del listado de señales.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "copy-sync",
    6,
    10 * 60_000,
    "Has actualizado el catálogo demasiadas veces. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const requested = (body as { pages?: unknown }).pages;
  const pages =
    typeof requested === "number" && Number.isFinite(requested)
      ? Math.min(MAX_PAGES, Math.max(1, Math.round(requested)))
      : undefined;

  if (syncStatus().running) {
    return Response.json(
      { ok: false, error: "Ya hay una actualización en curso." },
      { status: 409 },
    );
  }

  try {
    const result = await syncSignals({ pages });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo actualizar el catálogo de señales.",
      },
      { status: 502 },
    );
  }
}
