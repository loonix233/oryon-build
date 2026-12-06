import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkQuota, quotaResponse } from "@/lib/billing/quota";
import { bridgeHealth, bridgeSymbol } from "@/lib/live/bridge";
import { removeDeployments } from "@/lib/live/cleanup";
import { ensureRuntime } from "@/lib/live/runtime";
import { normalizeSizingMode } from "@/lib/live/sizing";
import { timeframeSchema } from "@/lib/strategy/schema";
import {
  createLiveDeployment,
  listLiveDeployments,
  type DeploymentMode,
} from "@/lib/persistence/live";
import { limitUserAction } from "@/lib/rate-limit";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureRuntime();
  const deployments = await listLiveDeployments(user.id);
  return Response.json({ ok: true, deployments });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "live-deployments",
    30,
    10 * 60_000,
    "Has creado demasiados despliegues seguidos. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as {
    versionId?: unknown;
    mode?: unknown;
    symbol?: unknown;
    timeframe?: unknown;
    entryMode?: unknown;
    lossTimeStopBars?: unknown;
    riskPct?: unknown;
    sizingMode?: unknown;
    fixedAmount?: unknown;
    fixedLots?: unknown;
    maxOpenPositions?: unknown;
    closeAtR?: unknown;
    stopLossX?: unknown;
    maxDailyLossPct?: unknown;
    allowReal?: unknown;
  };

  if (typeof payload.versionId !== "string" || !payload.versionId) {
    return Response.json(
      { ok: false, error: "Falta la versión de la estrategia." },
      { status: 400 },
    );
  }

  const mode: DeploymentMode = payload.mode === "live" ? "live" : "dry";
  const symbol =
    typeof payload.symbol === "string" ? payload.symbol.trim().toUpperCase() : "";

  if (!symbol) {
    return Response.json(
      { ok: false, error: "Elige un símbolo del bróker." },
      { status: 400 },
    );
  }

  // En simulación se permite crear el despliegue aunque el puente esté
  // apagado: quedará parado y se activará cuando MT5 esté disponible. En real
  // seguimos exigiendo validar el símbolo contra el bróker.
  try {
    const { symbol: info, tick } = await bridgeSymbol(symbol);
    if (info.trade_mode === 0) {
      return Response.json(
        {
          ok: false,
          error: `El símbolo ${symbol} está deshabilitado para operar en este bróker.`,
        },
        { status: 400 },
      );
    }
    if (!tick) {
      return Response.json(
        {
          ok: false,
          error: `El bróker no devuelve precios para ${symbol}. Elige otro símbolo.`,
        },
        { status: 400 },
      );
    }
  } catch (error) {
    if (mode === "live") {
      const raw =
        error instanceof Error
          ? error.message
          : "No se pudo validar el símbolo con el puente de MT5.";
      const message = raw.startsWith("Símbolo no encontrado")
        ? `El bróker no tiene el símbolo ${symbol}. Comprueba el nombre en tu terminal; las cuentas demo de MetaQuotes no ofrecen CFD de cripto.`
        : raw;
      return Response.json({ ok: false, error: message }, { status: 503 });
    }
  }

  // La cuenta de destino la decide el terminal abierto. Se valida aquí para no
  // crear un despliegue real/demo que luego no pueda arrancar.
  if (mode === "live") {
    try {
      const health = await bridgeHealth();
      const real = health.account.trade_mode !== 0;
      if (real && payload.allowReal !== true) {
        return Response.json(
          {
            ok: false,
            error:
              "La cuenta conectada es real. Marca «Permitir cuenta real» para crear el despliegue.",
          },
          { status: 422 },
        );
      }
      if (!real && payload.allowReal === true) {
        return Response.json(
          {
            ok: false,
            error:
              "La cuenta conectada es demo; no se puede autorizar como cuenta real.",
          },
          { status: 422 },
        );
      }
    } catch {
      return Response.json(
        {
          ok: false,
          error: "No se pudo comprobar la cuenta de MetaTrader 5.",
        },
        { status: 503 },
      );
    }
  }

  const quota = await checkQuota(user.id, "deployments", 1);
  if (!quota.allowed) return quotaResponse(quota);

  const result = await createLiveDeployment(user.id, {
    versionId: payload.versionId,
    mode,
    symbol,
    timeframe: timeframeSchema.safeParse(payload.timeframe).success
      ? (payload.timeframe as "1m" | "5m" | "15m" | "1h" | "4h" | "1d")
      : undefined,
    entryMode:
      payload.entryMode === "everyCandle" ? "everyCandle" : "signal",
    lossTimeStopBars:
      typeof payload.lossTimeStopBars === "number" &&
      Number.isFinite(payload.lossTimeStopBars)
        ? Math.max(0, Math.min(50, Math.trunc(payload.lossTimeStopBars)))
        : 0,
    riskPct:
      typeof payload.riskPct === "number" && Number.isFinite(payload.riskPct)
        ? payload.riskPct
        : 1,
    sizingMode: normalizeSizingMode(payload.sizingMode),
    fixedAmount:
      typeof payload.fixedAmount === "number" &&
      Number.isFinite(payload.fixedAmount)
        ? payload.fixedAmount
        : undefined,
    fixedLots:
      typeof payload.fixedLots === "number" &&
      Number.isFinite(payload.fixedLots)
        ? payload.fixedLots
        : undefined,
    maxOpenPositions:
      typeof payload.maxOpenPositions === "number" &&
      Number.isFinite(payload.maxOpenPositions)
        ? payload.maxOpenPositions
        : undefined,
    closeAtR:
      typeof payload.closeAtR === "number" && Number.isFinite(payload.closeAtR)
        ? payload.closeAtR
        : undefined,
    stopLossX:
      typeof payload.stopLossX === "number" && Number.isFinite(payload.stopLossX)
        ? payload.stopLossX
        : undefined,
    maxDailyLossPct:
      typeof payload.maxDailyLossPct === "number" &&
      Number.isFinite(payload.maxDailyLossPct)
        ? payload.maxDailyLossPct
        : 3,
    allowReal: payload.allowReal === true,
  });

  return Response.json(result, { status: result.ok ? 201 : 422 });
}

/** Borra todos los despliegues del usuario. Detiene y cierra los que estén activos. */
export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const result = await removeDeployments(user.id);
  return Response.json(result);
}
