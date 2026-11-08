import { z } from "zod";
import { authorizeOffice } from "@/lib/office/access";
import { limitIpAction } from "@/lib/rate-limit";
import { buildSystemPrompt, getEmployee, resolveModel } from "@/lib/office/company";
import { chatCompletion, extractJson, isLlmConfigured } from "@/lib/office/llm";
import {
  fallbackAnalysis,
  normalizeAnalysis,
  snapshotForPrompt,
  type MarketAnalysis,
} from "@/lib/office/market-analysis";
import {
  getMarketSnapshot,
  isSafeSymbol,
  type MarketKind,
} from "@/lib/office/markets";

const bodySchema = z.object({
  symbol: z.string().min(1).max(20),
  market: z.enum(["crypto", "stocks"]).default("crypto"),
  model: z.string().max(80).optional(),
});

const SYSTEM = `Devuelve SOLO un objeto JSON válido, sin fences ni texto extra:
{
  "bias": "alcista|bajista|neutral",
  "confidence": 0-100,
  "thesis": "2-4 frases con los números que justifican el sesgo",
  "levels": { "entry": number|null, "stop": number|null, "target1": number|null, "target2": number|null, "riskReward": number|null },
  "scenarios": [{"name": "...", "condition": "...", "target": "..."}],
  "risks": ["3-6 riesgos concretos"],
  "catalysts": ["2-4 cosas verificables que revisar; no inventes noticias"],
  "invalidation": "qué cierra la tesis, con precio y condición",
  "checklist": ["3-6 pasos accionables antes de operar"]
}

Reglas:
- Usa EXCLUSIVAMENTE los datos de mercado del mensaje. No inventes precios, noticias ni fundamentales.
- Los niveles deben ser coherentes: en sesgo alcista stop < entry < target; en bajista target < entry < stop.
- Si el sesgo es neutral, entry/stop/target pueden ser null, pero explica el rango.
- Ajusta el riesgo al ATR y nombra la volatilidad.
- No prometas rentabilidad. Es análisis educativo, no asesoramiento financiero.`;

export async function POST(request: Request) {
  const unauthorized = await authorizeOffice(request);
  if (unauthorized) return unauthorized;

  const limited = await limitIpAction(
    request,
    "office-analysis",
    30,
    10 * 60_000,
    "Has pedido demasiados análisis seguidos. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json(
      { ok: false, error: "Petición inválida: indica symbol y market.", code: "bad_request" },
      { status: 400 },
    );
  }

  if (!isSafeSymbol(body.symbol)) {
    return Response.json(
      { ok: false, error: "Símbolo no válido.", code: "bad_symbol" },
      { status: 400 },
    );
  }

  const market = body.market as MarketKind;

  let snapshot;
  try {
    snapshot = await getMarketSnapshot(body.symbol, market);
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `No se pudo cargar ${body.symbol}: ${error.message}`
            : "No se pudo cargar el activo.",
        code: "market_unavailable",
      },
      { status: 502 },
    );
  }

  const analyst = getEmployee("ledger") ?? getEmployee("quant");
  const model = resolveModel(analyst?.id ?? "ledger", body.model);
  const rules = fallbackAnalysis(snapshot);

  if (!isLlmConfigured() || !analyst) {
    return Response.json({
      ok: true,
      mode: "rules",
      model: null,
      symbol: snapshot.display,
      market,
      snapshot,
      analysis: rules,
      notice:
        "Análisis por reglas (tendencia, RSI, ATR y soportes). Configura la IA para el informe del analista.",
      disclaimer:
        "Contenido educativo. No es asesoramiento financiero. Los datos pueden retrasarse o contener errores.",
    });
  }

  const system = `${buildSystemPrompt(analyst)}
${SYSTEM}`;

  const user = `Datos de mercado (timeframe 1h) para ${snapshot.display}:
${snapshotForPrompt(snapshot)}

Genera el análisis JSON ahora. Si el activo es una acción, adapta catalizadores a resultados/macro genéricos sin inventar fechas.`;

  const result = await chatCompletion({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.25,
    maxTokens: 1800,
    timeoutMs: 70_000,
  });

  if (!result.ok) {
    return Response.json({
      ok: true,
      mode: "rules",
      model,
      symbol: snapshot.display,
      market,
      snapshot,
      analysis: rules,
      notice: `La IA falló (${result.error}). Se muestra el análisis por reglas.`,
      disclaimer:
        "Contenido educativo. No es asesoramiento financiero. Los datos pueden retrasarse o contener errores.",
    });
  }

  let analysis: MarketAnalysis = rules;
  try {
    analysis = normalizeAnalysis(extractJson(result.text), snapshot);
  } catch {
    analysis = rules;
  }

  return Response.json({
    ok: true,
    mode: "ai",
    model: result.model,
    symbol: snapshot.display,
    market,
    snapshot,
    analysis,
    analyst: {
      id: analyst.id,
      name: analyst.name,
      role: analyst.role,
    },
    disclaimer:
      "Contenido educativo. No es asesoramiento financiero. Verifica los datos en tu broker/exchange antes de operar.",
  });
}
