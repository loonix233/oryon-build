export interface TradingViewAlert {
  action: "open" | "close" | "none";
  side: "long" | "short" | "";
  symbol: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  text: string;
}

function number(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function sideFrom(value: string): "long" | "short" | "" {
  const normalized = value.trim().toLowerCase();
  if (["buy", "long", "largo", "compra"].includes(normalized)) return "long";
  if (["sell", "short", "corto", "venta"].includes(normalized)) return "short";
  return "";
}

/**
 * TradingView manda el cuerpo como texto (a veces JSON y a veces una frase).
 * Aceptamos ambos formatos y no inventamos campos que no vengan.
 */
export function parseTradingViewAlert(raw: string): TradingViewAlert | null {
  const source = raw.trim();
  if (!source) return null;

  try {
    const payload = JSON.parse(source) as Record<string, unknown>;
    if (payload && typeof payload === "object") {
      const side = sideFrom(
        text(payload.side) ||
          text(payload.action) ||
          text(payload.signal) ||
          text(payload.order),
      );
      const actionValue = text(payload.action).toLowerCase();
      const action: TradingViewAlert["action"] =
        actionValue === "close" || actionValue === "exit"
          ? "close"
          : side
            ? "open"
            : "none";
      const symbol = (
        text(payload.symbol) ||
        text(payload.ticker) ||
        text(payload.pair)
      )
        .toUpperCase()
        .slice(0, 24);
      const entry =
        number(payload.entry) ??
        number(payload.price) ??
        number(payload.close);
      const sl =
        number(payload.sl) ??
        number(payload.stop) ??
        number(payload.stop_loss) ??
        number(payload.stopLoss);
      const tp =
        number(payload.tp) ??
        number(payload.target) ??
        number(payload.take_profit) ??
        number(payload.takeProfit);

      if (symbol && (side || action !== "none")) {
        return {
          action,
          side,
          symbol,
          entry,
          sl,
          tp,
          text: text(payload.message) || source.slice(0, 1_000),
        };
      }
    }
  } catch {
    // Texto libre: se intenta con la expresión regular de abajo.
  }

  const side = /\b(buy|long|largo|compra)\b/i.test(source)
    ? "long"
    : /\b(sell|short|corto|venta)\b/i.test(source)
      ? "short"
      : "";
  const ignored = new Set([
    "BUY",
    "SELL",
    "LONG",
    "SHORT",
    "ENTRY",
    "PRICE",
    "TARGET",
    "STOP",
    "LARGO",
    "CORTO",
    "COMPRA",
    "VENTA",
  ]);
  const tokens = source.toUpperCase().match(/[A-Z]{3,10}(?:[\/\-_][A-Z]{3,10})?/g) ?? [];
  const symbolToken = tokens.find((token) => {
    const normalized = token.replace(/[\/\-_]/g, "");
    return !ignored.has(normalized) && normalized.length >= 6;
  });
  const symbol = symbolToken?.replace(/[\/\-_]/g, "") ?? "";
  const priceMatch = source.match(
    /(?:@|entry|entrada|price|precio)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i,
  );
  const slMatch = source.match(/(?:sl|stop)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i);
  const tpMatch = source.match(
    /(?:tp|target|objetivo)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i,
  );

  if (!symbol || !side) return null;

  return {
    action: "open",
    side,
    symbol,
    entry: priceMatch ? number(priceMatch[1]) : null,
    sl: slMatch ? number(slMatch[1]) : null,
    tp: tpMatch ? number(tpMatch[1]) : null,
    text: source.slice(0, 1_000),
  };
}
