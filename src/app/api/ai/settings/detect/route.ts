import { detectLocalAi } from "@/lib/ai/config";
import { getSessionUser } from "@/lib/auth/session";
import { limitUserAction } from "@/lib/rate-limit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json(
      { ok: false, error: "Inicia sesión para buscar proveedores." },
      { status: 401 },
    );
  }

  const limited = await limitUserAction(
    user.id,
    "ai-detect",
    10,
    10 * 60_000,
    "Has buscado proveedores demasiadas veces. Espera unos minutos.",
  );
  if (limited) return limited;

  const found = await detectLocalAi(true);
  if (!found) {
    return Response.json({ ok: true, found: false });
  }

  return Response.json({
    ok: true,
    found: true,
    provider: found.provider,
    label: found.label,
    baseUrl: found.baseUrl,
    model: found.model,
    models: found.models,
  });
}
