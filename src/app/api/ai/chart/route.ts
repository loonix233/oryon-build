import { getVerifiedApiUser } from "@/lib/auth/api";
import {
  aiNotConfiguredResponse,
  requestAiJson,
} from "@/lib/ai/client";
import {
  checkDesktopDailyQuota,
  checkQuota,
  dailyQuotaResponse,
  quotaResponse,
  recordUsage,
} from "@/lib/billing/quota";
import { limitUserAction } from "@/lib/rate-limit";
import { parseChartPlan } from "@/lib/ai/chart-plan";
import { resolveAiConfig } from "@/lib/ai/config";
import { createAiProposal } from "@/lib/ai/proposals";
import { prisma } from "@/lib/db";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { groupLabel } from "@/lib/strategy/describe";
import { validateStrategy } from "@/lib/strategy/schema";

const AI_BARS = 320;
const PROMPT_CANDLES = 90;

/**
 * Solo se vincula la propuesta a una versión que pertenezca al usuario. Si el
 * id no es suyo o no existe, se guarda sin versión en lugar de rechazarla.
 */
async function ownedVersionId(
  userId: string,
  value: unknown,
): Promise<string | null> {
  if (typeof value !== "string" || value.length === 0) return null;

  const version = await prisma.strategyVersion.findFirst({
    where: { id: value, strategy: { userId } },
    select: { id: true },
  });

  return version?.id ?? null;
}

const SYSTEM_PROMPT = `Eres el operador técnico de Oryon. Analizas un gráfico de velas ya descargado y propones UNA operación para el tramo siguiente. No eres asesor financiero, no prometes rentabilidad y no envías órdenes: tu salida es una propuesta que el usuario revisa.

Devuelve SOLO un objeto JSON, sin markdown ni texto alrededor, con esta forma exacta:

{
  "action": "long" | "short" | "wait",
  "entry": number | null,
  "stop": number | null,
  "target": number | null,
  "confidence": 0-100,
  "horizon": "p. ej. próximas 8-24 velas",
  "rationale": "2-4 frases en español",
  "invalidation": "qué precio o condición invalidaría la idea"
}

Reglas:
- Usa solo las velas, la estrategia y el backtest que recibes; no inventes noticias ni fundamentales.
- Los precios son absolutos en la escala del activo, nunca porcentajes.
- En un largo: stop < entry < target. En un corto: target < entry < stop.
- Si no hay ventaja clara o faltan datos: action "wait" con entry, stop y target en null, y explica por qué.
- La confianza es una estimación subjetiva, no una probabilidad.
- Escribe rationale, horizon e invalidation en español neutro. rationale como máximo 4 frases.
- No añadas campos ni repitas el JSON fuera del objeto.`;

function readNumber(value: unknown, minimum = -Infinity): number | null {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum
    ? value
    : null;
}

function readMetrics(value: unknown) {
  const metrics =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  return {
    operaciones: readNumber(metrics.totalTrades, 0),
    winRatePct: readNumber(metrics.winRatePct),
    retornoNetoPct: readNumber(metrics.netProfitPct),
    drawdownMaxPct: readNumber(metrics.maxDrawdownPct),
    profitFactor: readNumber(metrics.profitFactor),
    sharpe: readNumber(metrics.sharpe),
  };
}

export async function POST(request: Request) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const limited = await limitUserAction(
    user.id,
    "ai-chart",
    20,
    10 * 60_000,
    "Has pedido demasiados análisis seguidos. Espera unos minutos.",
  );
  if (limited) return limited;

  const daily = await checkDesktopDailyQuota(user.id, "ai");
  if (daily.limited) return dailyQuotaResponse(daily);
  const quota = await checkQuota(user.id, "aiCallsPerMonth", 1);
  if (!quota.allowed) return quotaResponse(quota);

  const config = await resolveAiConfig(user.id);
  if (!config.configured) return aiNotConfiguredResponse();

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload = body as {
    strategy?: unknown;
    dataSource?: unknown;
    metrics?: unknown;
    versionId?: unknown;
  };

  const validation = validateStrategy(payload.strategy);

  if (!validation.ok) {
    return Response.json(
      { error: "Estrategia no válida.", issues: validation.errors },
      { status: 422 },
    );
  }

  const strategy = validation.strategy;
  const dataSource: DataSource =
    payload.dataSource === "synthetic" ? "synthetic" : "real";

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars: AI_BARS,
    },
    dataSource,
  );

  if (loaded.candles.length < 40) {
    return Response.json(
      {
        error:
          "No hay suficientes velas para analizar este gráfico. Prueba otra temporalidad o más muestra.",
      },
      { status: 422 },
    );
  }

  const recent = loaded.candles.slice(-PROMPT_CANDLES).map((candle) => ({
    t: candle.time,
    o: candle.open,
    h: candle.high,
    l: candle.low,
    c: candle.close,
  }));

  const lastClose = loaded.candles[loaded.candles.length - 1].close;

  const context = {
    activo: strategy.symbol,
    mercado: strategy.market,
    temporalidad: strategy.timeframe,
    precioActual: lastClose,
    estrategia: {
      nombre: strategy.name,
      direccion: strategy.direction,
      revertirEnSenalContraria: strategy.reverseOnOpposite,
      indicadores: strategy.indicators.map((indicator) => ({
        tipo: indicator.kind,
        periodo: indicator.period,
      })),
      entradaLargo: groupLabel(strategy.entry.long, strategy.indicators),
      entradaCorto: groupLabel(strategy.entry.short, strategy.indicators),
      salidaLargo: groupLabel(strategy.exit.long, strategy.indicators),
      salidaCorto: groupLabel(strategy.exit.short, strategy.indicators),
      riesgo: strategy.risk,
      costes: strategy.costs,
    },
    backtest: readMetrics(payload.metrics),
    velas: recent,
    nota:
      "Las velas van de la más antigua a la más reciente. t está en milisegundos UTC.",
  };

  const ai = await requestAiJson(
    SYSTEM_PROMPT,
    JSON.stringify(context),
    0.1,
    config,
  );

  if (!ai.ok) {
    return Response.json(
      { error: ai.error, code: ai.code },
      { status: ai.status },
    );
  }

  const candidate =
    ai.data && typeof ai.data === "object" && "plan" in ai.data
      ? (ai.data as { plan?: unknown }).plan
      : ai.data;

  const plan = parseChartPlan(candidate);

  if (!plan) {
    return Response.json(
      {
        error:
          "La IA no devolvió una propuesta válida para este gráfico. Inténtalo de nuevo.",
      },
      { status: 422 },
    );
  }

  /**
   * Coherencia con el precio real: un stop al 10 % de su valor o un objetivo
   * absurdo romperían la escala del gráfico. Se descarta la propuesta en vez
   * de dibujar líneas imposibles.
   */
  if (plan.action !== "wait") {
    const levels = [plan.entry, plan.stop, plan.target].filter(
      (level): level is number => typeof level === "number",
    );
    const sane = levels.every(
      (level) => level >= lastClose * 0.5 && level <= lastClose * 1.5,
    );

    if (!sane) {
      return Response.json(
        {
          error:
            "La IA propuso precios fuera de rango para este activo. Inténtalo de nuevo.",
        },
        { status: 422 },
      );
    }
  }

  // Solo se descuenta cuando la llamada ha producido una propuesta válida y
  // coherente con el precio. Un fallo del proveedor, un timeout o una
  // respuesta inservible no consume cuota.
  await recordUsage(user.id, "ai", 1, { route: "ai-chart" });

  const lastBarTime = loaded.candles[loaded.candles.length - 1].time;

  let proposalId: string | null = null;
  let proposalStatus: string | null = null;

  try {
    proposalId = await createAiProposal(user.id, {
      strategyName: strategy.name,
      versionId: await ownedVersionId(user.id, payload.versionId),
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      dataSource,
      provider: loaded.provider,
      model: ai.model,
      plan,
      lastClose,
      lastBarTime,
    });
    proposalStatus =
      plan.action === "wait"
        ? "wait"
        : dataSource === "synthetic"
          ? "untracked"
          : "open";
  } catch (error) {
    // El historial no debe impedir que el usuario vea la propuesta.
    console.error("[ai/chart] no se pudo guardar la propuesta:", error);
  }

  return Response.json({
    ok: true,
    plan,
    model: ai.model,
    source: loaded.source,
    provider: loaded.provider,
    warnings: loaded.warnings,
    proposalId,
    proposalStatus,
  });
}
