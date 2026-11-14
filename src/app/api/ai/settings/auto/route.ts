import {
  candidateProvidersForKey,
  listProviderModels,
  pickModel,
} from "@/lib/ai/auto";
import { encryptSecret } from "@/lib/ai/secrets";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Conecta la IA con solo la clave: deduce el proveedor, comprueba la clave y
 * guarda URL, modelo y protocolo. Si la clave no encaja con ningún proveedor
 * conocido, la interfaz ofrece la configuración manual.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ ok: false, code: "unauthorized" }, { status: 401 });
  }

  const limited = await limitUserAction(
    user.id,
    "ai-auto",
    12,
    10 * 60_000,
    "Has probado demasiadas claves. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, code: "invalid_body" }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const apiKey =
    typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";

  if (apiKey.length < 10 || apiKey.length > 500) {
    return Response.json({ ok: false, code: "invalid_key" }, { status: 422 });
  }

  const candidates = candidateProvidersForKey(apiKey);
  if (candidates.length === 0) {
    return Response.json({ ok: false, code: "unrecognized" }, { status: 422 });
  }

  for (const candidate of candidates) {
    const available = await listProviderModels(candidate, apiKey);
    if (!available) continue;

    const model = pickModel(candidate, available);
    if (!model) continue;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        aiBaseUrl: candidate.baseUrl,
        aiModel: model,
        aiProtocol: candidate.protocol,
        aiApiKey: encryptSecret(apiKey),
      },
    });

    return Response.json({
      ok: true,
      provider: candidate.label,
      protocol: candidate.protocol,
      baseUrl: candidate.baseUrl,
      model,
    });
  }

  return Response.json(
    {
      ok: false,
      code: "not_verified",
      tried: candidates.map((candidate) => candidate.label),
      suggested: {
        protocol: candidates[0].protocol,
        baseUrl: candidates[0].baseUrl,
        model: candidates[0].models[0] ?? "",
      },
    },
    { status: 422 },
  );
}
