import { VERIFICATION_REQUIRED_ERROR } from "@/lib/auth/api";
import { getSessionUser } from "@/lib/auth/session";
import { aiSettingsView, normalizeBaseUrl } from "@/lib/ai/config";
import { normalizeProtocol } from "@/lib/ai/providers";
import { encryptSecret } from "@/lib/ai/secrets";
import { prisma } from "@/lib/db";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";

function unauthorized() {
  return Response.json(
    { ok: false, error: "Inicia sesión para configurar la IA." },
    { status: 401 },
  );
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  return Response.json({ ok: true, settings: await aiSettingsView(user.id) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  if (!user.emailVerifiedAt && process.env.ORYON_SINGLE_USER !== "true") {
    return Response.json(
      { ok: false, error: VERIFICATION_REQUIRED_ERROR },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  if (payload.clear === true) {
    await prisma.user.update({
      where: { id: user.id },
      data: { aiBaseUrl: "", aiApiKey: "", aiModel: "", aiProtocol: "openai" },
    });
    return Response.json({
      ok: true,
      settings: await aiSettingsView(user.id),
    });
  }

  const baseUrl = normalizeBaseUrl(
    typeof payload.baseUrl === "string" ? payload.baseUrl : "",
  );
  const model =
    typeof payload.model === "string" ? payload.model.trim().slice(0, 120) : "";
  const apiKey =
    typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";
  const protocol = normalizeProtocol(payload.protocol);
  const clearKey = payload.clearKey === true;

  if (baseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(baseUrl);
    } catch {
      return Response.json(
        { ok: false, error: "La URL del proveedor no es válida." },
        { status: 422 },
      );
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return Response.json(
        { ok: false, error: "La URL debe empezar por http:// o https://." },
        { status: 422 },
      );
    }
    try {
      await assertSafeRemoteUrl(baseUrl, {
        allowLocal: allowPrivateNetwork(),
      });
    } catch (error) {
      return Response.json(
        {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : "La URL del proveedor no es segura.",
        },
        { status: 422 },
      );
    }
  }

  const data: {
    aiBaseUrl: string;
    aiModel: string;
    aiProtocol: string;
    aiApiKey?: string;
  } = {
    aiBaseUrl: baseUrl,
    aiModel: model,
    aiProtocol: protocol,
  };

  if (clearKey) {
    data.aiApiKey = "";
  } else if (apiKey) {
    data.aiApiKey = encryptSecret(apiKey);
  }

  await prisma.user.update({ where: { id: user.id }, data });

  return Response.json({
    ok: true,
    settings: await aiSettingsView(user.id),
  });
}
