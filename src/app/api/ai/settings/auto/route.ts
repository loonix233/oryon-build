import {
  candidateProvidersForKey,
  fetchProviderModels,
  normalizeApiKey,
  pickFallbackModel,
  pickModel,
  providerById,
} from "@/lib/ai/auto";
import { testAiConnection } from "@/lib/ai/client";
import { encryptSecret } from "@/lib/ai/secrets";
import { saveAiProvider } from "@/lib/ai/store";
import { VERIFICATION_REQUIRED_ERROR } from "@/lib/auth/api";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Conecta la IA con solo la clave: deduce el proveedor, comprueba la clave y
 * guarda URL, modelo y protocolo. Si el prefijo no se reconoce, la interfaz
 * pide elegir el proveedor y lo envía en `provider`; nunca se prueba a ciegas
 * contra todos los proveedores.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ ok: false, code: "unauthorized" }, { status: 401 });
  }

  if (!user.emailVerifiedAt && process.env.ORYON_SINGLE_USER !== "true") {
    return Response.json(
      { ok: false, code: "verification_required", error: VERIFICATION_REQUIRED_ERROR },
      { status: 403 },
    );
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
  const apiKey = normalizeApiKey(
    typeof payload.apiKey === "string" ? payload.apiKey : "",
  );
  const requestedProvider =
    typeof payload.provider === "string" ? payload.provider.trim() : "";

  if (apiKey.length < 8 || apiKey.length > 500) {
    return Response.json({ ok: false, code: "invalid_key" }, { status: 422 });
  }

  const explicit = requestedProvider ? providerById(requestedProvider) : null;
  if (requestedProvider && !explicit) {
    return Response.json(
      { ok: false, code: "unknown_provider" },
      { status: 422 },
    );
  }

  const candidates = explicit ? [explicit] : candidateProvidersForKey(apiKey);
  if (candidates.length === 0) {
    return Response.json(
      {
        ok: false,
        code: "unrecognized",
        needsProvider: true,
      },
      { status: 422 },
    );
  }

  for (const candidate of candidates) {
    const listed = await fetchProviderModels(candidate, apiKey);
    let model: string | null = null;

    if (listed.ok) {
      model =
        pickModel(candidate, listed.models) ??
        pickFallbackModel(listed.models);
    } else if (
      listed.status &&
      [403, 404, 405, 501].includes(listed.status)
    ) {
      // Algunos proveedores no publican /models pero sí aceptan chat. Se
      // comprueba con una petición mínima antes de descartar la clave.
      const preferred = candidate.models[0];
      if (preferred) {
        const check = await testAiConnection({
          baseUrl: candidate.baseUrl,
          model: preferred,
          apiKey,
          protocol: candidate.protocol,
          local: false,
          configured: true,
          source: "user",
        });
        if (check.ok) model = preferred;
      }
    }

    if (!model) continue;

    const saved = await saveAiProvider(user.id, {
      label: `${candidate.label} · ${model}`,
      providerId: candidate.id,
      protocol: candidate.protocol,
      baseUrl: candidate.baseUrl,
      model,
      apiKey,
      activate: true,
    });

    if (!saved.ok) {
      // Base antigua sin tabla de APIs: al menos deja la configuración activa.
      await prisma.user.update({
        where: { id: user.id },
        data: {
          aiBaseUrl: candidate.baseUrl,
          aiModel: model,
          aiProtocol: candidate.protocol,
          aiApiKey: encryptSecret(apiKey),
        },
      });
    }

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
