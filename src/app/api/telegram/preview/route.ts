import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { requestAiJson } from "@/lib/ai/client";
import { resolveAiConfig } from "@/lib/ai/config";
import { parseAiSignal, parseSignalText } from "@/lib/telegram/parse";

const SYSTEM_PROMPT = `Eres un extractor de órdenes de trading. Recibes un mensaje de un canal de señales.
Devuelve SOLO un objeto JSON con esta forma:
{"action":"open|close|modify|none","symbol":"XAUUSD","side":"buy|sell|","entry":number|null,"sl":number|null,"tp":number|null,"confidence":0..1,"reason":"breve"}
Reglas:
- "none" si el mensaje no es una orden.
- symbol en mayúsculas, sin sufijos. Traduce oro→XAUUSD, plata→XAGUSD.
- "confidence" SIEMPRE un número entre 0 y 1 (nunca texto).
- No inventes datos. Si dudas, baja la confianza.`;

/**
 * Prueba de lectura sin guardar nada: sirve para calibrar antes de conectar
 * los mensajes reales.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const body = (await request.json().catch(() => null)) as { text?: unknown };
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!text) {
    return Response.json(
      { ok: false, error: "Escribe un mensaje para probarlo." },
      { status: 400 },
    );
  }

  const parsed = parseSignalText(text);
  if (parsed.action !== "none") {
    return Response.json({ ok: true, source: "reglas", parsed });
  }

  const config = await resolveAiConfig(user.id);
  if (!config.configured) {
    return Response.json({
      ok: true,
      source: "reglas",
      parsed,
      note: "Las reglas no lo entienden y no hay IA configurada para intentarlo.",
    });
  }

  const result = await requestAiJson(SYSTEM_PROMPT, text, 0.2, config);
  if (!result.ok) {
    return Response.json({
      ok: true,
      source: "reglas",
      parsed,
      note: result.error,
    });
  }

  const ai = parseAiSignal(result.data);
  if (!ai) {
    return Response.json({ ok: true, source: "ia", parsed });
  }

  return Response.json({ ok: true, source: "ia", parsed: ai });
}
