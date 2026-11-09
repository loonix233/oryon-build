import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  createIntegration,
  listIntegrations,
} from "@/lib/integrations/store";
import { isIntegrationKind } from "@/lib/integrations/types";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  return Response.json({ ok: true, integrations: await listIntegrations(user.id) });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  if (!isIntegrationKind(payload.kind)) {
    return Response.json(
      { ok: false, error: "Tipo de integración no válido." },
      { status: 422 },
    );
  }

  const config =
    payload.config && typeof payload.config === "object" && !Array.isArray(payload.config)
      ? (payload.config as Record<string, unknown>)
      : {};

  const result = await createIntegration(user.id, {
    kind: payload.kind,
    label: typeof payload.label === "string" ? payload.label : undefined,
    config,
    secret: typeof payload.secret === "string" ? payload.secret : undefined,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: 400 },
    );
  }
  return Response.json(result, { status: 201 });
}
