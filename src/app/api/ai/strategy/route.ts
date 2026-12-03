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
import { resolveAiConfig } from "@/lib/ai/config";
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_PROMPT_CHARS = 2_000;

// La generación puede tardar; en Vercel el máximo de Hobby es 60 s.
export const maxDuration = 60;

const SYSTEM_PROMPT = `Eres el generador de estrategias de Oryon. Conviertes una petición en español en una definición JSON válida. No eres un asesor financiero: no prometas rentabilidad.

Devuelve SOLO un objeto JSON, sin markdown ni texto alrededor, con esta forma exacta:

{
  "strategy": {
    "schemaVersion": 1,
    "name": "nombre corto",
    "description": "una o dos frases",
    "market": "forex" | "crypto",
    "symbol": "EURUSD",
    "timeframe": "1m" | "5m" | "15m" | "1h" | "4h" | "1d",
    "direction": "long" | "short" | "both",
    "reverseOnOpposite": true,
    "indicators": [
      { "id": "rsi_14", "kind": "rsi", "period": 14, "source": "close" },
      { "id": "macd_12_26_9", "kind": "macd", "period": 12, "period2": 26, "period3": 9, "source": "close" }
    ],
    "entry": { "long": GRUPO | null, "short": GRUPO | null },
    "exit": { "long": GRUPO | null, "short": GRUPO | null },
    "risk": {
      "positionSizePct": 10,
      "stopLossPct": 2,
      "takeProfitPct": 4,
      "maxBarsInTrade": null
    },
    "costs": { "spreadPct": 0.01, "commissionPct": 0.02, "slippagePct": 0.01 }
  },
  "notes": "una frase en español explicando la propuesta"
}

GRUPO = { "mode": "all" | "any", "conditions": [CONDICIÓN | GRUPO] }
CONDICIÓN = { "left": OPERANDO, "op": "gt" | "gte" | "lt" | "lte" | "crossAbove" | "crossBelow", "right": OPERANDO }
OPERANDO =
  { "type": "price", "field": "open" | "high" | "low" | "close" } |
  { "type": "indicator", "indicatorId": "ID" } |
  { "type": "constant", "value": 30 }

Reglas:
- Usa entre 1 y 3 indicadores. Cada id debe ser snake_case, empezar por letra y ser único (por ejemplo "rsi_14", "ema_20").
- "kind" solo puede ser uno de estos valores: sma, ema, wma, smma, hma, dema, tema, vwma, kama, rsi, stochK, stochD, stochRsiK, stochRsiD, williamsR, cci, roc, momentum, trix, dpo, cmo, rvi, adx, plusDI, minusDI, aroonUp, aroonDown, aroonOsc, ultimate, macd, macdSignal, macdHist, ppo, ppoSignal, ppoHist, bollingerUpper, bollingerMiddle, bollingerLower, bollingerPercentB, bollingerBandwidth, keltnerUpper, keltnerMiddle, keltnerLower, donchianUpper, donchianMiddle, donchianLower, supertrend, supertrendDirection, ichimokuTenkan, ichimokuKijun, ichimokuSpanA, ichimokuSpanB, atr, natr, stddev, variance, trueRange, obv, mfi, adLine, cmf, vwap, volumeSma, forceIndex, easeOfMovement, awesomeOscillator.
- "period2", "period3" y "multiplier" son opcionales. Úsalos solo cuando el indicador los necesite: MACD/PPO (rápido, lento, señal), Ichimoku (tenkan, kijun, span B), estocásticos (periodo y señal), Bollinger/Keltner/SuperTrend (multiplicador), Ultimate (tres periodos) y AO (rápido y lento).
- Las condiciones solo pueden referenciar ids declarados en "indicators".
- Si direction es "both", entry.long y entry.short son obligatorios.
- Si direction es "long", entry.short debe ser null; si es "short", entry.long debe ser null.
- "entry" y "exit" son siempre objetos con las dos claves. Si no hay salida, escribe null dentro: "exit": { "long": null, "short": null }. Nunca pongas null como valor de entry o exit.
- Incluye siempre "risk" y "costs" completos.
- Los porcentajes son números normales: 2 significa 2 %.
- stopLossPct y takeProfitPct pueden ser null para desactivarlos; maxBarsInTrade es entero o null.
- No añadas campos que no aparezcan en el formato.
- name máximo 80 caracteres; description máximo 500.
- Si el usuario no concreta mercado, símbolo o temporalidad, conserva los de la estrategia base; si no hay base, usa forex/EURUSD/1h.
- Escribe name, description y notes en español neutro.
- Mantén la estrategia simple y comprensible.
- Prioriza estrategias robustas y de alta probabilidad: usa un filtro de tendencia y una entrada de retroceso o agotamiento, en lugar de perseguir el precio.
- Ajusta stop y objetivo a la volatilidad (ATR) o a porcentajes coherentes con la temporalidad. El objetivo debe superar los costes de spread, comisión y deslizamiento; si no, la estrategia perderá en el backtest.
- No prometas un win rate ni una rentabilidad concreta. Si el usuario pide muchos aciertos, busca señales con confirmación, pero mantén el beneficio neto y evita el sobreajuste.`;

interface AiStrategyBody {
  prompt?: unknown;
  base?: unknown;
}

/**
 * Corrige variaciones habituales de los modelos (exit: null, risk ausente)
 * antes de validar. El esquema sigue siendo estricto; esto solo evita
 * rechazar propuestas que son válidas en intención.
 */
function normalizeProposal(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;

  const candidate = { ...(value as Record<string, unknown>) };

  for (const key of ["entry", "exit"] as const) {
    if (candidate[key] === null || candidate[key] === undefined) {
      candidate[key] = { long: null, short: null };
    }
  }

  if (candidate.indicators === null || candidate.indicators === undefined) {
    candidate.indicators = [];
  }

  if (candidate.risk === null || candidate.risk === undefined) {
    candidate.risk = {};
  }

  if (candidate.costs === null || candidate.costs === undefined) {
    candidate.costs = {};
  }

  return candidate;
}

export async function POST(request: Request) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const limited = await limitUserAction(
    user.id,
    "ai-strategy",
    20,
    10 * 60_000,
    "Has pedido demasiadas propuestas seguidas. Espera unos minutos.",
  );
  if (limited) return limited;

  const daily = await checkDesktopDailyQuota(user.id, "ai");
  if (daily.limited) return dailyQuotaResponse(daily);
  const quota = await checkQuota(user.id, "aiCallsPerMonth", 1);
  if (!quota.allowed) return quotaResponse(quota);

  const config = await resolveAiConfig(user.id);
  if (!config.configured) return aiNotConfiguredResponse();

  let body: AiStrategyBody;

  try {
    body = (await request.json()) as AiStrategyBody;
  } catch {
    return Response.json(
      { error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const prompt =
    typeof body.prompt === "string" ? body.prompt.trim().slice(0, MAX_PROMPT_CHARS) : "";

  if (prompt.length < 8) {
    return Response.json(
      { error: "Describe la estrategia con un poco más de detalle." },
      { status: 400 },
    );
  }

  const baseValidation = body.base ? validateStrategy(body.base) : null;
  const base = baseValidation?.ok ? baseValidation.strategy : null;

  const userContent = base
    ? `Petición del usuario:\n${prompt}\n\nEstrategia base (modifícala solo en lo necesario y conserva lo que no se pida cambiar):\n${JSON.stringify(
        base,
      )}`
    : `Petición del usuario:\n${prompt}\n\nNo hay estrategia base: crea una desde cero.`;

  const ai = await requestAiJson(SYSTEM_PROMPT, userContent, 0.2, config);

  if (!ai.ok) {
    return Response.json(
      { error: ai.error, code: ai.code },
      { status: ai.status },
    );
  }

  const parsed = ai.data;

  const candidate =
    parsed && typeof parsed === "object" && "strategy" in parsed
      ? (parsed as { strategy?: unknown }).strategy
      : parsed;

  const validation = validateStrategy(normalizeProposal(candidate));

  if (!validation.ok) {
    return Response.json(
      {
        error: "La propuesta de la IA no cumple el esquema de Oryon.",
        issues: validation.errors,
      },
      { status: 422 },
    );
  }

  // Solo se descuenta cuando la llamada ha producido una propuesta válida.
  // Un fallo del proveedor o una respuesta inservible no consume cuota.
  await recordUsage(user.id, "ai", 1, { route: "ai-strategy" });

  const notes =
    parsed &&
    typeof parsed === "object" &&
    typeof (parsed as { notes?: unknown }).notes === "string"
      ? (parsed as { notes: string }).notes.slice(0, 300)
      : "";

  return Response.json({
    strategy: validation.strategy,
    notes,
    model: ai.model,
  });
}
