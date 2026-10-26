import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { validateStrategy } from "@/lib/strategy/schema";

const BASE_URL = (
  process.env.ORYON_AI_BASE_URL ??
  process.env.OPENAI_BASE_URL ??
  "https://api.openai.com/v1"
).replace(/\/$/, "");

/**
 * Los proveedores locales (proxy de Copilot, Ollama, LM Studio) no usan clave.
 * Para ellos basta con apuntar ORYON_AI_BASE_URL a localhost.
 */
const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(
  BASE_URL,
);

const API_KEY =
  process.env.ORYON_AI_API_KEY ??
  process.env.OPENAI_API_KEY ??
  (IS_LOCAL ? "local" : "");
const MODEL =
  process.env.ORYON_AI_MODEL ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";

const TIMEOUT_MS = 45_000;
const MAX_PROMPT_CHARS = 2_000;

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
      { "id": "rsi_14", "kind": "rsi" | "sma" | "ema" | "atr", "period": 14, "source": "close" }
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
- Mantén la estrategia simple y comprensible.`;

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

function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start < 0 || end <= start) {
    throw new Error("La respuesta no contiene un objeto JSON.");
  }

  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!API_KEY) {
    return Response.json(
      {
        error:
          "La generación con IA no está configurada. Define ORYON_AI_API_KEY (o OPENAI_API_KEY) y reinicia el servidor. Si usas un proveedor local, apunta ORYON_AI_BASE_URL a localhost.",
        code: "not_configured",
      },
      { status: 503 },
    );
  }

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

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        `[ai/strategy] proveedor ${response.status}: ${detail.slice(0, 300)}`,
      );
      return Response.json(
        {
          error: `El proveedor de IA respondió con error ${response.status}. Revisa la configuración del modelo.`,
        },
        { status: 502 },
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };

    const content = payload.choices?.[0]?.message?.content;

    if (typeof content !== "string" || content.trim().length === 0) {
      return Response.json(
        { error: "El proveedor de IA devolvió una respuesta vacía." },
        { status: 502 },
      );
    }

    let parsed: unknown;

    try {
      parsed = extractJson(content);
    } catch {
      return Response.json(
        { error: "La IA no devolvió un JSON válido. Inténtalo de nuevo." },
        { status: 502 },
      );
    }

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

    const notes =
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as { notes?: unknown }).notes === "string"
        ? (parsed as { notes: string }).notes.slice(0, 300)
        : "";

    return Response.json({
      strategy: validation.strategy,
      notes,
      model: MODEL,
    });
  } catch (error) {
    if (timedOut) {
      return Response.json(
        { error: "La IA tardó demasiado en responder. Inténtalo de nuevo." },
        { status: 504 },
      );
    }

    console.error("[ai/strategy] error de red:", error);
    return Response.json(
      {
        error: IS_LOCAL
          ? "No se pudo contactar con el proveedor local. ¿Está arrancado el proxy de Copilot? Ejecuta `npm run ai:proxy`."
          : "No se pudo contactar con el proveedor de IA.",
        code: IS_LOCAL ? "local_unreachable" : "network_error",
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}
