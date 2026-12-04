import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkQuota, quotaResponse } from "@/lib/billing/quota";
import { botNameFor, startBot } from "@/lib/live/bot";
import { removeDeployments } from "@/lib/live/cleanup";
import { prisma } from "@/lib/db";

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

  // El piloto puede reutilizar despliegues existentes. Solo cuentan los
  // símbolos nuevos para no bloquear una simple reanudación.
  const version = await prisma.strategyVersion.findFirst({
    where: { id: payload.versionId, strategy: { userId: user.id } },
    select: { strategy: { select: { name: true } } },
  });
  if (version) {
    const botName = botNameFor(version.strategy.name);
    const existing = await prisma.deployment.findMany({
      where: { userId: user.id, botName },
      select: { symbol: true },
    });
    const existingSymbols = new Set(
      existing.map((deployment) => deployment.symbol.toUpperCase()),
    );
    const newSymbols = symbols
      .map((symbol) => symbol.trim().toUpperCase())
      .filter((symbol) => symbol && !existingSymbols.has(symbol));
    const quota = await checkQuota(user.id, "deployments", newSymbols.length);
    if (!quota.allowed) return quotaResponse(quota);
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
 * Renombra un piloto completo (`?botName=...`). Solo cambia la etiqueta de
 * sus despliegues; no toca la estrategia ni reinicia la evaluación.
 */
export async function PATCH(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const current = (searchParams.get("botName") ?? "").trim();
  if (!current) {
    return Response.json(
      { ok: false, error: "Falta el piloto que quieres renombrar." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { botName?: unknown }
    | null;
  const botName =
    typeof body?.botName === "string"
      ? body.botName.trim().replace(/\s+/g, " ").slice(0, 80)
      : "";
  if (!botName) {
    return Response.json(
      { ok: false, error: "El nombre no puede estar vacío." },
      { status: 422 },
    );
  }

  if (botName !== current) {
    const clash = await prisma.deployment.findFirst({
      where: { userId: user.id, botName },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { ok: false, error: "Ya existe un piloto con ese nombre." },
        { status: 409 },
      );
    }
  }

  const updated = await prisma.deployment.updateMany({
    where: { userId: user.id, botName: current },
    data: { botName },
  });
  if (updated.count === 0) {
    return Response.json(
      { ok: false, error: "El piloto no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true, updated: updated.count, botName });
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
