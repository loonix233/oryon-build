import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { startBot } from "@/lib/live/bot";
import { removeDeployments } from "@/lib/live/cleanup";

/**
 * Crea (o reanuda) un piloto multi-mercado desde la app.
 * La lógica vive en `startBot` para compartirla con el control remoto.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as {
    versionId?: unknown;
    symbols?: unknown;
    riskPct?: unknown;
    maxDailyLossPct?: unknown;
  };

  if (typeof payload.versionId !== "string" || !payload.versionId) {
    return Response.json(
      { ok: false, error: "Elige una estrategia guardada." },
      { status: 400 },
    );
  }

  const symbols = Array.isArray(payload.symbols)
    ? payload.symbols.filter((item): item is string => typeof item === "string")
    : [];

  if (symbols.length === 0) {
    return Response.json(
      { ok: false, error: "Selecciona al menos un mercado." },
      { status: 400 },
    );
  }

  const result = await startBot({
    userId: user.id,
    versionId: payload.versionId,
    symbols,
    riskPct:
      typeof payload.riskPct === "number" && Number.isFinite(payload.riskPct)
        ? payload.riskPct
        : 3,
    maxDailyLossPct:
      typeof payload.maxDailyLossPct === "number" &&
      Number.isFinite(payload.maxDailyLossPct)
        ? payload.maxDailyLossPct
        : 3,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error, invalid: result.invalid },
      { status: result.status },
    );
  }

  return Response.json(
    {
      ok: true,
      botName: result.botName,
      started: result.started,
      reused: result.reused,
      invalid: result.invalid,
      errors: result.errors,
      riskPerSymbol: result.riskPerSymbol,
      totalRisk: result.totalRisk,
    },
    { status: result.status },
  );
}

/**
 * Borra un piloto completo (`?botName=...`) o todos los pilotos creados.
 * Los despliegues sueltos de «Operar» no se tocan.
 */
export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const botName = (searchParams.get("botName") ?? "").trim();

  const result = botName
    ? await removeDeployments(user.id, { botName })
    : await removeDeployments(user.id, { onlyPilots: true });

  return Response.json(result);
}
