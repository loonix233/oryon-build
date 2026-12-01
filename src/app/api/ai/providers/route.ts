import { testAiConnection } from "@/lib/ai/client";
import { fetchProviderModels } from "@/lib/ai/auto";
import { normalizeProtocol } from "@/lib/ai/providers";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";
import {
  activateAiProvider,
  deleteAiProvider,
  moveAiProvider,
  providerConfig,
  saveAiProvider,
  type AiProviderInput,
} from "@/lib/ai/store";
import { aiSettingsView, normalizeBaseUrl } from "@/lib/ai/config";
import { VERIFICATION_REQUIRED_ERROR } from "@/lib/auth/api";
import { getSessionUser } from "@/lib/auth/session";
import { limitUserAction } from "@/lib/rate-limit";

function unauthorized() {
  return Response.json(
    { ok: false, error: "Inicia sesión para gestionar tus APIs de IA." },
    { status: 401 },
  );
}

/** Lista las APIs guardadas y cuál está activa. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const settings = await aiSettingsView(user.id);
  return Response.json({
    ok: true,
    providers: settings.providers,
    activeProviderId: settings.activeProviderId,
  });
}

/**
 * Crear/editar una API, activarla o probarla.
 *
 * Body: `{ action: "save" | "activate" | "test", ... }`.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  if (!user.emailVerifiedAt && process.env.ORYON_SINGLE_USER !== "true") {
    return Response.json(
      { ok: false, error: VERIFICATION_REQUIRED_ERROR },
      { status: 403 },
    );
  }

  const limited = await limitUserAction(
    user.id,
    "ai-providers",
    60,
    10 * 60_000,
    "Has hecho demasiados cambios en tus APIs. Espera unos minutos.",
  );
  if (limited) return limited;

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
  const action = typeof payload.action === "string" ? payload.action : "save";
  const id = typeof payload.id === "string" ? payload.id : "";

  if (action === "activate") {
    if (!id) {
      return Response.json(
        { ok: false, error: "Falta la API que quieres usar." },
        { status: 400 },
      );
    }
    const activated = await activateAiProvider(user.id, id);
    if (!activated.ok) {
      return Response.json(
        { ok: false, error: activated.error },
        { status: 404 },
      );
    }
    return Response.json({
      ok: true,
      settings: await aiSettingsView(user.id),
    });
  }

  if (action === "test") {
    if (!id) {
      return Response.json(
        { ok: false, error: "Falta la API que quieres probar." },
        { status: 400 },
      );
    }
    const config = await providerConfig(user.id, id);
    if (!config) {
      return Response.json(
        { ok: false, error: "Esa API ya no existe." },
        { status: 404 },
      );
    }
    const result = await testAiConnection(config);
    return Response.json(result, { status: result.ok ? 200 : 422 });
  }

  if (action === "models") {
    const rawBase =
      typeof payload.baseUrl === "string" ? payload.baseUrl.trim() : "";
    const rawKey =
      typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";
    const protocol = normalizeProtocol(payload.protocol);

    let baseUrl = rawBase;
    let apiKey = rawKey;

    if (id) {
      const config = await providerConfig(user.id, id);
      if (!config) {
        return Response.json(
          { ok: false, error: "Esa API ya no existe." },
          { status: 404 },
        );
      }
      baseUrl = config.baseUrl;
      apiKey = apiKey || config.apiKey;
    } else {
      if (!baseUrl) {
        return Response.json(
          { ok: false, error: "Falta la URL del proveedor." },
          { status: 400 },
        );
      }
      try {
        baseUrl = normalizeBaseUrl(baseUrl);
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

    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(
      (() => {
        try {
          return new URL(baseUrl).hostname;
        } catch {
          return "";
        }
      })(),
    );
    if (!apiKey && !local) {
      return Response.json(
        { ok: false, error: "Pega la clave para cargar los modelos." },
        { status: 422 },
      );
    }

    const listed = await fetchProviderModels(
      {
        id:
          typeof payload.providerId === "string"
            ? payload.providerId
            : "custom",
        label: "",
        protocol,
        baseUrl,
        models: [],
      },
      apiKey || "local",
    );

    if (!listed.ok) {
      return Response.json(
        { ok: false, error: "No se pudieron cargar los modelos." },
        { status: 422 },
      );
    }

    const models = listed.models.filter(
      (model) =>
        !/(embed|whisper|tts|audio|speech|transcri|moderation|rerank|image|dall|ocr)/i.test(
          model,
        ),
    );
    return Response.json({ ok: true, models: models.slice(0, 80) });
  }

  if (action === "move") {
    if (!id) {
      return Response.json(
        { ok: false, error: "Falta la API que quieres mover." },
        { status: 400 },
      );
    }
    const direction = payload.direction === "up" ? "up" : "down";
    const moved = await moveAiProvider(user.id, id, direction);
    if (!moved.ok) {
      return Response.json(
        { ok: false, error: moved.error },
        { status: 404 },
      );
    }
    return Response.json({
      ok: true,
      settings: await aiSettingsView(user.id),
    });
  }

  if (action !== "save") {
    return Response.json(
      { ok: false, error: "Acción no reconocida." },
      { status: 400 },
    );
  }

  const input: AiProviderInput = {
    id: id || undefined,
    label: typeof payload.label === "string" ? payload.label : undefined,
    providerId:
      typeof payload.providerId === "string" ? payload.providerId : undefined,
    protocol: typeof payload.protocol === "string" ? payload.protocol : undefined,
    baseUrl: typeof payload.baseUrl === "string" ? payload.baseUrl : "",
    model: typeof payload.model === "string" ? payload.model : "",
    apiKey: typeof payload.apiKey === "string" ? payload.apiKey : undefined,
    activate: payload.activate !== false,
  };

  const saved = await saveAiProvider(user.id, input);
  if (!saved.ok) {
    return Response.json({ ok: false, error: saved.error }, { status: 422 });
  }

  return Response.json({
    ok: true,
    provider: saved.provider,
    settings: await aiSettingsView(user.id),
  });
}

/** Elimina una API concreta. Si era la activa, pasa a la siguiente. */
export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const id = (url.searchParams.get("id") ?? "").trim();
  if (!id) {
    return Response.json(
      { ok: false, error: "Falta la API que quieres eliminar." },
      { status: 400 },
    );
  }

  const result = await deleteAiProvider(user.id, id);
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 404 });
  }

  return Response.json({
    ok: true,
    settings: await aiSettingsView(user.id),
  });
}
