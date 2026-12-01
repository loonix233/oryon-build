import { testAiConnection } from "@/lib/ai/client";
import { normalizeBaseUrl } from "@/lib/ai/config";
import { normalizeProtocol } from "@/lib/ai/providers";
import { decryptSecret } from "@/lib/ai/secrets";
import { VERIFICATION_REQUIRED_ERROR } from "@/lib/auth/api";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Prueba la configuración que el usuario tiene en pantalla, aunque todavía no
 * la haya guardado. Si deja la clave vacía solo se reutiliza la guardada
 * cuando la URL y el protocolo no han cambiado: así una sesión robada no puede
 * enviar la clave a un servidor distinto.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json(
      { ok: false, code: "unauthorized" },
      { status: 401 },
    );
  }

  if (!user.emailVerifiedAt && process.env.ORYON_SINGLE_USER !== "true") {
    return Response.json(
      { ok: false, code: "verification_required", error: VERIFICATION_REQUIRED_ERROR },
      { status: 403 },
    );
  }

  const limited = await limitUserAction(
    user.id,
    "ai-test",
    20,
    10 * 60_000,
    "Has probado la conexión demasiadas veces. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, code: "invalid_body" },
      { status: 400 },
    );
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const baseUrl = normalizeBaseUrl(
    typeof payload.baseUrl === "string" ? payload.baseUrl : "",
  );
  const model =
    typeof payload.model === "string" ? payload.model.trim().slice(0, 120) : "";
  const protocol = normalizeProtocol(payload.protocol);
  const typedKey =
    typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";

  if (!baseUrl || !model) {
    return Response.json(
      { ok: false, code: "missing_fields" },
      { status: 422 },
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return Response.json(
      { ok: false, code: "invalid_url" },
      { status: 422 },
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return Response.json(
      { ok: false, code: "invalid_url" },
      { status: 422 },
    );
  }

  const saved = await prisma.user.findUnique({
    where: { id: user.id },
    select: { aiBaseUrl: true, aiApiKey: true, aiProtocol: true },
  });

  const sameEndpoint =
    Boolean(saved?.aiApiKey) &&
    normalizeBaseUrl(saved?.aiBaseUrl ?? "") === baseUrl &&
    normalizeProtocol(saved?.aiProtocol) === protocol;

  const apiKey =
    typedKey || (sameEndpoint && saved ? decryptSecret(saved.aiApiKey) : "");

  const result = await testAiConnection({
    baseUrl,
    model,
    apiKey,
    protocol,
    local: /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(parsed.hostname),
    configured: Boolean(apiKey),
    source: "user",
  });

  return Response.json({
    ok: result.ok,
    code: result.code,
    status: result.status,
    detail: result.detail,
    message: result.message,
    latencyMs: result.latencyMs,
    protocol,
    model: result.model ?? model,
    suggestedModel: result.suggestedModel,
  });
}
