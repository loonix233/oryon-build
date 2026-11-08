import { detectLocalAi } from "@/lib/ai/config";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json(
      { ok: false, error: "Inicia sesión para buscar proveedores." },
      { status: 401 },
    );
  }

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
