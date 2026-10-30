import type {
  Condition,
  ConditionGroup,
  Operand,
  Strategy,
} from "@/lib/strategy/schema";

/**
 * Exportación a MQL5.
 *
 * Genera un expert advisor legible a partir de la misma definición que usa el
 * editor y el motor. No intenta ser una traducción byte a byte del backtest:
 * el EA opera con el bróker (ejecución a mercado, stops del lado del servidor),
 * así que el resultado puede diferir. Las advertencias se muestran en la UI.
 */

const TIMEFRAME: Record<Strategy["timeframe"], string> = {
  "1m": "PERIOD_M1",
  "5m": "PERIOD_M5",
  "15m": "PERIOD_M15",
  "1h": "PERIOD_H1",
  "4h": "PERIOD_H4",
  "1d": "PERIOD_D1",
};

const PRICE_FN: Record<"open" | "high" | "low" | "close", string> = {
  open: "iOpen",
  high: "iHigh",
  low: "iLow",
  close: "iClose",
};

const APPLIED_PRICE: Record<"open" | "high" | "low" | "close", string> = {
  open: "PRICE_OPEN",
  high: "PRICE_HIGH",
  low: "PRICE_LOW",
  close: "PRICE_CLOSE",
};

export interface Mql5Export {
  code: string;
  fileName: string;
  warnings: string[];
}

function mqlNumber(value: number): string {
  if (!Number.isFinite(value)) return "0.0";
  const fixed = value
    .toFixed(6)
    .replace(/0+$/, "")
    .replace(/\.$/, "");
  return fixed.includes(".") ? fixed : `${fixed}.0`;
}

function commentText(value: string, max = 300): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\*\//g, "* /")
    .replace(/"/g, "'")
    .replace(/\\/g, "/")
    .trim()
    .slice(0, max);
}

function slug(value: string): string {
  const base = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return base || "estrategia";
}

/**
 * MetaEditor es más feliz con ASCII puro. Los acentos solo aparecen en
 * comentarios y mensajes, así que se transliteran sin tocar la lógica.
 */
function ascii(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/·/g, "-");
}

function operandExpr(operand: Operand, shift: number): string {
  switch (operand.type) {
    case "price":
      return `${PRICE_FN[operand.field]}(_Symbol, TF, ${shift})`;
    case "constant":
      return mqlNumber(operand.value);
    case "indicator":
      return `g_${operand.indicatorId}[${shift}]`;
    case "pattern":
      switch (operand.pattern) {
        case "bullishEngulfing":
          return `PatBullEngulf(TF, ${shift})`;
        case "bearishEngulfing":
          return `PatBearEngulf(TF, ${shift})`;
        case "hammer":
          return `PatHammer(TF, ${shift})`;
        case "shootingStar":
          return `PatShootingStar(TF, ${shift})`;
        case "doji":
          return `PatDoji(TF, ${shift})`;
        case "breakoutHigh":
          return `PatBreakHigh(TF, ${operand.bars}, ${shift})`;
        case "breakoutLow":
          return `PatBreakLow(TF, ${operand.bars}, ${shift})`;
      }
  }
}

/** Velas máximas que necesita una ruptura para poder evaluarse. */
function patternBars(group: ConditionGroup | null): number {
  if (!group) return 0;
  let max = 0;
  for (const node of group.conditions) {
    if ("mode" in node) {
      max = Math.max(max, patternBars(node));
      continue;
    }
    for (const operand of [node.left, node.right]) {
      if (operand.type === "pattern") max = Math.max(max, operand.bars);
    }
  }
  return max;
}

const PATTERN_HELPERS = `//--- Patrones de velas
int PatBullEngulf(ENUM_TIMEFRAMES tf, int s)
{
   double o1 = iOpen(_Symbol, tf, s), c1 = iClose(_Symbol, tf, s);
   double o2 = iOpen(_Symbol, tf, s + 1), c2 = iClose(_Symbol, tf, s + 1);
   if(c1 > o1 && c2 < o2 && o1 <= c2 && c1 >= o2 && (c1 - o1) > (o2 - c2)) return 1;
   return 0;
}

int PatBearEngulf(ENUM_TIMEFRAMES tf, int s)
{
   double o1 = iOpen(_Symbol, tf, s), c1 = iClose(_Symbol, tf, s);
   double o2 = iOpen(_Symbol, tf, s + 1), c2 = iClose(_Symbol, tf, s + 1);
   if(c1 < o1 && c2 > o2 && o1 >= c2 && c1 <= o2 && (o1 - c1) > (c2 - o2)) return 1;
   return 0;
}

int PatHammer(ENUM_TIMEFRAMES tf, int s)
{
   double o = iOpen(_Symbol, tf, s), c = iClose(_Symbol, tf, s);
   double h = iHigh(_Symbol, tf, s), l = iLow(_Symbol, tf, s);
   double body = MathAbs(c - o), range = h - l;
   double lower = MathMin(o, c) - l, upper = h - MathMax(o, c);
   if(range <= 0.0) return 0;
   if(body <= range * 0.35 && lower >= body * 2.0 && upper <= range * 0.25) return 1;
   return 0;
}

int PatShootingStar(ENUM_TIMEFRAMES tf, int s)
{
   double o = iOpen(_Symbol, tf, s), c = iClose(_Symbol, tf, s);
   double h = iHigh(_Symbol, tf, s), l = iLow(_Symbol, tf, s);
   double body = MathAbs(c - o), range = h - l;
   double lower = MathMin(o, c) - l, upper = h - MathMax(o, c);
   if(range <= 0.0) return 0;
   if(body <= range * 0.35 && upper >= body * 2.0 && lower <= range * 0.25) return 1;
   return 0;
}

int PatDoji(ENUM_TIMEFRAMES tf, int s)
{
   double o = iOpen(_Symbol, tf, s), c = iClose(_Symbol, tf, s);
   double h = iHigh(_Symbol, tf, s), l = iLow(_Symbol, tf, s);
   double range = h - l;
   if(range <= 0.0) return 0;
   return (MathAbs(c - o) <= range * 0.1) ? 1 : 0;
}

int PatBreakHigh(ENUM_TIMEFRAMES tf, int bars, int s)
{
   double highest = -1e308;
   for(int i = 1; i <= bars; i++)
   {
      double value = iHigh(_Symbol, tf, s + i);
      if(value > highest) highest = value;
   }
   return (iClose(_Symbol, tf, s) > highest) ? 1 : 0;
}

int PatBreakLow(ENUM_TIMEFRAMES tf, int bars, int s)
{
   double lowest = 1e308;
   for(int i = 1; i <= bars; i++)
   {
      double value = iLow(_Symbol, tf, s + i);
      if(value < lowest) lowest = value;
   }
   return (iClose(_Symbol, tf, s) < lowest) ? 1 : 0;
}`;

function conditionExpr(condition: Condition): string {
  const left = operandExpr(condition.left, 1);
  const right = operandExpr(condition.right, 1);

  switch (condition.op) {
    case "gt":
      return `(${left} > ${right})`;
    case "gte":
      return `(${left} >= ${right})`;
    case "lt":
      return `(${left} < ${right})`;
    case "lte":
      return `(${left} <= ${right})`;
    case "crossAbove":
      return `(${operandExpr(condition.left, 2)} <= ${operandExpr(
        condition.right,
        2,
      )} && ${left} > ${right})`;
    case "crossBelow":
      return `(${operandExpr(condition.left, 2)} >= ${operandExpr(
        condition.right,
        2,
      )} && ${left} < ${right})`;
  }
}

function groupExpr(group: ConditionGroup): string {
  const parts = group.conditions.map((node) =>
    "mode" in node ? groupExpr(node) : conditionExpr(node),
  );
  const joiner = group.mode === "all" ? " && " : " || ";
  return `(${parts.join(joiner)})`;
}

function signalFunction(name: string, group: ConditionGroup | null): string {
  const body = group ? `   return ${groupExpr(group)};` : "   return false;";
  return `bool ${name}()\n{\n${body}\n}\n`;
}

function indicatorHandle(strategy: Strategy, id: string): string {
  const indicator = strategy.indicators.find((item) => item.id === id);
  if (!indicator) return "INVALID_HANDLE";

  switch (indicator.kind) {
    case "sma":
      return `iMA(_Symbol, TF, ${indicator.period}, 0, MODE_SMA, ${APPLIED_PRICE[indicator.source]})`;
    case "ema":
      return `iMA(_Symbol, TF, ${indicator.period}, 0, MODE_EMA, ${APPLIED_PRICE[indicator.source]})`;
    case "rsi":
      return `iRSI(_Symbol, TF, ${indicator.period}, ${APPLIED_PRICE[indicator.source]})`;
    case "atr":
      return `iATR(_Symbol, TF, ${indicator.period})`;
  }
}

export function exportToMql5(strategy: Strategy): Mql5Export {
  const warnings: string[] = [];
  const tf = TIMEFRAME[strategy.timeframe];
  const patternWindow = Math.max(
    patternBars(strategy.entry.long),
    patternBars(strategy.entry.short),
    patternBars(strategy.exit.long),
    patternBars(strategy.exit.short),
  );
  const minBars =
    Math.max(
      3,
      patternWindow + 2,
      ...strategy.indicators.map((indicator) => indicator.period),
    ) + 3;

  warnings.push(
    "El tamaño se calcula como % del equity convertido a lotes con el contrato del símbolo; tu bróker puede redondear o exigir mínimos distintos. Con cuentas pequeñas el cálculo puede quedar por debajo del lote mínimo y el EA no abrirá la operación.",
    "Spread, comisión y slippage no se configuran en el EA: ajústalos en el Strategy Tester o en las condiciones de tu bróker.",
    "El EA entra a mercado al abrir la vela siguiente; Oryon ejecuta al cierre de la vela de señal. Los precios pueden diferir por el hueco de apertura.",
    "El stop y el objetivo los gestiona el bróker. Si una vela toca ambos, el resultado puede no coincidir con el motor de Oryon.",
  );

  if (strategy.direction === "both" && strategy.reverseOnOpposite) {
    warnings.push(
      "Con reversión activada, una señal contraria cierra la posición y abre la opuesta en la misma vela. Comprueba si tu cuenta es netting o hedging.",
    );
  }

  if (strategy.market === "forex") {
    warnings.push(
      `El EA opera el símbolo del gráfico, no «${strategy.symbol}» de forma fija. Adjúntalo al equivalente exacto de tu bróker (por ejemplo, EURUSD.a).`,
    );
  }

  const indicatorGlobals = strategy.indicators
    .map(
      (indicator) =>
        `int h_${indicator.id} = INVALID_HANDLE;\ndouble g_${indicator.id}[];`,
    )
    .join("\n");

  const initIndicators = strategy.indicators
    .map((indicator) => {
      const handle = indicatorHandle(strategy, indicator.id);
      return [
        `   ArraySetAsSeries(g_${indicator.id}, true);`,
        `   h_${indicator.id} = ${handle};`,
        `   if(h_${indicator.id} == INVALID_HANDLE)`,
        `   {`,
        `      Print("Oryon: no se pudo crear el indicador ${indicator.id}");`,
        `      return INIT_FAILED;`,
        `   }`,
      ].join("\n");
    })
    .join("\n\n");

  const releaseIndicators = strategy.indicators
    .map(
      (indicator) =>
        `   if(h_${indicator.id} != INVALID_HANDLE) IndicatorRelease(h_${indicator.id});`,
    )
    .join("\n");

  const copyBuffers = strategy.indicators
    .map(
      (indicator) =>
        `   if(CopyBuffer(h_${indicator.id}, 0, 0, 3, g_${indicator.id}) < 3) return false;`,
    )
    .join("\n");

  const canLong = strategy.direction !== "short";
  const canShort = strategy.direction !== "long";

  const description = commentText(strategy.description);
  const name = commentText(strategy.name, 80);

  const stopDefault = strategy.risk.stopLossPct ?? 0;
  const targetDefault = strategy.risk.takeProfitPct ?? 0;
  const barsDefault = strategy.risk.maxBarsInTrade ?? 0;

  const reversalLines: string[] = [];

  if (strategy.reverseOnOpposite) {
    if (canShort) {
      reversalLines.push(
        `   if(isLong && ShortEntry())\n   {\n      CloseCurrent();\n      return;\n   }`,
      );
    }
    if (canLong) {
      reversalLines.push(
        `   if(!isLong && LongEntry())\n   {\n      CloseCurrent();\n      return;\n   }`,
      );
    }
  }

  const reversalBlock =
    reversalLines.length > 0
      ? `\n   // Reversión en señal contraria.\n${reversalLines.join("\n")}\n`
      : "";

  const code = `//+------------------------------------------------------------------+
//| oryon_${slug(strategy.name)}.mq5
//| Generado por Oryon. Estrategia como datos, no como promesas.
//| Revisa el código y pruébalo en el Strategy Tester antes de operar.
//+------------------------------------------------------------------+
#property copyright "Oryon"
#property version   "1.00"
#property description "${name}"
#property description "${description}"

#include <Trade\\Trade.mqh>

//--- Estrategia: ${name}
//--- Símbolo de referencia: ${strategy.symbol} · ${strategy.market} · ${strategy.timeframe}

input double InpRiskPercent    = ${mqlNumber(strategy.risk.positionSizePct)};   // % del equity por operación
input double InpStopLossPct    = ${mqlNumber(stopDefault)};   // Stop loss en % (0 = sin stop)
input double InpTakeProfitPct  = ${mqlNumber(targetDefault)};   // Take profit en % (0 = sin objetivo)
input int    InpMaxBars        = ${barsDefault};      // Cierre por tiempo en velas (0 = sin límite)
input long   InpMagic          = 20261025; // Magic number
input int    InpSlippagePoints = 10;       // Deslizamiento máximo (puntos)

const ENUM_TIMEFRAMES TF = ${tf};
const int MIN_BARS = ${minBars};

${indicatorGlobals}

CTrade trade;

${PATTERN_HELPERS}

//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber((ulong)InpMagic);
   trade.SetDeviationInPoints((ulong)InpSlippagePoints);
   trade.SetTypeFillingBySymbol(_Symbol);

${initIndicators}

   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
${releaseIndicators}
}

//+------------------------------------------------------------------+
bool IsNewBar()
{
   static datetime lastBar = 0;
   datetime current = iTime(_Symbol, TF, 0);
   if(current == lastBar) return false;
   lastBar = current;
   return true;
}

//+------------------------------------------------------------------+
bool UpdateBuffers()
{
${copyBuffers ? `${copyBuffers}\n   return true;` : "   return true;"}
}

//+------------------------------------------------------------------+
bool SelectMyPosition()
{
   for(int i = PositionsTotal() - 1; i >= 0; --i)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         (long)PositionGetInteger(POSITION_MAGIC) == InpMagic)
         return true;
   }
   return false;
}

//+------------------------------------------------------------------+
void CloseCurrent()
{
   ulong ticket = (ulong)PositionGetInteger(POSITION_TICKET);
   if(!trade.PositionClose(ticket))
      Print("Oryon: no se pudo cerrar la posición ", ticket, ": ", trade.ResultComment());
}

//+------------------------------------------------------------------+
double NormalizeLots(double lots)
{
   double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(step <= 0.0) step = 0.01;
   lots = MathFloor(lots / step) * step;
   if(lots < minLot) return 0.0;
   if(lots > maxLot) lots = maxLot;
   int digits = (int)MathMax(0.0, MathRound(-MathLog10(step)));
   return NormalizeDouble(lots, digits);
}

//+------------------------------------------------------------------+
void OpenTrade(bool isLong)
{
   double price = isLong
      ? SymbolInfoDouble(_Symbol, SYMBOL_ASK)
      : SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double contract = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   if(price <= 0.0 || contract <= 0.0) return;

   double notional = AccountInfoDouble(ACCOUNT_EQUITY) * InpRiskPercent / 100.0;
   double lots = NormalizeLots(notional / (price * contract));
   if(lots <= 0.0)
   {
      Print("Oryon: el tamaño calculado es menor que el lote mínimo del símbolo.");
      return;
   }

   double margin = 0.0;
   ENUM_ORDER_TYPE orderType = isLong ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(OrderCalcMargin(orderType, _Symbol, lots, price, margin) &&
      margin > AccountInfoDouble(ACCOUNT_MARGIN_FREE))
   {
      Print("Oryon: margen insuficiente para ", lots, " lotes.");
      return;
   }

   double sl = 0.0;
   double tp = 0.0;
   if(InpStopLossPct > 0.0)
      sl = isLong
         ? price * (1.0 - InpStopLossPct / 100.0)
         : price * (1.0 + InpStopLossPct / 100.0);
   if(InpTakeProfitPct > 0.0)
      tp = isLong
         ? price * (1.0 + InpTakeProfitPct / 100.0)
         : price * (1.0 - InpTakeProfitPct / 100.0);

   sl = NormalizeDouble(sl, _Digits);
   tp = NormalizeDouble(tp, _Digits);

   bool sent = isLong
      ? trade.Buy(lots, _Symbol, 0.0, sl, tp, "oryon")
      : trade.Sell(lots, _Symbol, 0.0, sl, tp, "oryon");

   if(!sent)
      Print("Oryon: orden rechazada (", trade.ResultRetcode(), "): ", trade.ResultComment());
}

//+------------------------------------------------------------------+
bool CanLong()
{
   return ${canLong ? "true" : "false"};
}

bool CanShort()
{
   return ${canShort ? "true" : "false"};
}

//+------------------------------------------------------------------+
${signalFunction("LongEntry", strategy.entry.long)}
${signalFunction("ShortEntry", strategy.entry.short)}
${signalFunction("ExitLong", strategy.exit.long)}
${signalFunction("ExitShort", strategy.exit.short)}
//+------------------------------------------------------------------+
void ManagePosition()
{
   if(!SelectMyPosition()) return;

   bool isLong = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;

   if(isLong && ExitLong())
   {
      CloseCurrent();
      return;
   }
   if(!isLong && ExitShort())
   {
      CloseCurrent();
      return;
   }

   if(InpMaxBars > 0)
   {
      datetime opened = (datetime)PositionGetInteger(POSITION_TIME);
      int barsHeld = iBarShift(_Symbol, TF, opened, false) + 1;
      if(barsHeld >= InpMaxBars)
      {
         CloseCurrent();
         return;
      }
   }
${reversalBlock}
}

//+------------------------------------------------------------------+
void CheckEntries()
{
   bool longSignal = CanLong() && LongEntry();
   bool shortSignal = CanShort() && ShortEntry();

   if(longSignal) OpenTrade(true);
   else if(shortSignal) OpenTrade(false);
}

//+------------------------------------------------------------------+
void OnTick()
{
   if(!IsNewBar()) return;
   if(Bars(_Symbol, TF) < MIN_BARS) return;
   if(!UpdateBuffers()) return;

   ManagePosition();

   if(!SelectMyPosition())
      CheckEntries();
}
//+------------------------------------------------------------------+
`;

  return {
    code: ascii(code),
    fileName: `oryon_${slug(strategy.name)}.mq5`,
    warnings,
  };
}
