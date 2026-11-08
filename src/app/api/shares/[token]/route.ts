import { limitIpAction } from "@/lib/rate-limit";
import { findSharedVersion } from "@/lib/strategy/share";
import { validateStrategy } from "@/lib/strategy/schema";
import { createStrategyExport } from "@/lib/strategy/transfer";

/** Descarga pública del JSON de un enlace compartido. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limited = await limitIpAction(
    request,
    "share-download",
    30,
    15 * 60_000,
    "Demasiadas descargas desde esta conexión. Espera un momento.",
  );
  if (limited) return limited;

  const { token } = await params;
  const shared = await findSharedVersion(token);
  if (!shared) {
    return Response.json(
      { ok: false, error: "El enlace no existe o ha sido revocado." },
      { status: 404 },
    );
  }

  const validation = validateStrategy(shared.version.definition);
  if (!validation.ok) {
    return Response.json(
      { ok: false, error: "La estrategia compartida no es válida." },
      { status: 422 },
    );
  }

  const payload = createStrategyExport(validation.strategy);
  const filename = `${validation.strategy.name
    .replace(/[^\w.-]+/g, "-")
    .toLowerCase()
    .slice(0, 60) || "estrategia"}.json`;

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
