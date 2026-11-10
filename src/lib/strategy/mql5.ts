import { indicatorParams } from "@/lib/strategy/indicator-meta";
import type {
  Condition,
  ConditionGroup,
  IndicatorSpec,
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
      return "0.0";
    case "higherTimeframe": {
      if (operand.source === "price") {
        return `${PRICE_FN[operand.field]}(_Symbol, ${TIMEFRAME[operand.timeframe]}, ${shift})`;
      }
      // El EA genera los indicadores en la temporalidad base. Las condiciones
      // multi-temporalidad se avisan en la UI de exportación; aquí se usa la
      // serie base para que el código siga compilando.
      return `g_${operand.indicatorId ?? "ind"}[${shift}]`;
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

interface IndicatorHandle {
  /** Expresión MQL5 del handle, o null si el indicador no se puede recrear. */
  handle: string | null;
  /** Buffer de CopyBuffer que corresponde a esta línea. */
  buffer: number;
}

function indicatorHandle(indicator: IndicatorSpec): IndicatorHandle {
  const params = indicatorParams(indicator);
  const price = APPLIED_PRICE[indicator.source];
  const p = params.period;

  switch (indicator.kind) {
    case "sma":
      return {
        handle: `iMA(_Symbol, TF, ${p}, 0, MODE_SMA, ${price})`,
        buffer: 0,
      };
    case "ema":
      return {
        handle: `iMA(_Symbol, TF, ${p}, 0, MODE_EMA, ${price})`,
        buffer: 0,
      };
    case "smma":
      return {
        handle: `iMA(_Symbol, TF, ${p}, 0, MODE_SMMA, ${price})`,
        buffer: 0,
      };
    case "wma":
      return {
        handle: `iMA(_Symbol, TF, ${p}, 0, MODE_LWMA, ${price})`,
        buffer: 0,
      };
    case "rsi":
      return { handle: `iRSI(_Symbol, TF, ${p}, ${price})`, buffer: 0 };
    case "atr":
      return { handle: `iATR(_Symbol, TF, ${p})`, buffer: 0 };
    case "stochK":
      return {
        handle: `iStochastic(_Symbol, TF, ${p}, ${params.period2}, 1, MODE_SMA, STO_LOWHIGH)`,
        buffer: 0,
      };
    case "stochD":
      return {
        handle: `iStochastic(_Symbol, TF, ${p}, ${params.period2}, 1, MODE_SMA, STO_LOWHIGH)`,
        buffer: 1,
      };
    case "williamsR":
      return { handle: `iWPR(_Symbol, TF, ${p})`, buffer: 0 };
    case "cci":
      return { handle: `iCCI(_Symbol, TF, ${p}, ${price})`, buffer: 0 };
    case "momentum":
      return { handle: `iMomentum(_Symbol, TF, ${p}, ${price})`, buffer: 0 };
    case "rvi":
      return { handle: `iRVI(_Symbol, TF, ${p})`, buffer: 0 };
    case "adx":
      return {
        handle: `iADX(_Symbol, TF, ${p})`,
        buffer: 0,
      };
    case "plusDI":
      return {
        handle: `iADX(_Symbol, TF, ${p})`,
        buffer: 1,
      };
    case "minusDI":
      return {
        handle: `iADX(_Symbol, TF, ${p})`,
        buffer: 2,
      };
    case "macd":
      return {
        handle: `iMACD(_Symbol, TF, ${p}, ${params.period2}, ${params.period3}, ${price})`,
        buffer: 0,
      };
    case "macdSignal":
      return {
        handle: `iMACD(_Symbol, TF, ${p}, ${params.period2}, ${params.period3}, ${price})`,
        buffer: 1,
      };
    case "bollingerUpper":
      return {
        handle: `iBands(_Symbol, TF, ${p}, 0, ${params.multiplier}, ${price})`,
        buffer: 1,
      };
    case "bollingerMiddle":
      return {
        handle: `iBands(_Symbol, TF, ${p}, 0, ${params.multiplier}, ${price})`,
        buffer: 0,
      };
    case "bollingerLower":
      return {
        handle: `iBands(_Symbol, TF, ${p}, 0, ${params.multiplier}, ${price})`,
        buffer: 2,
      };
    case "ichimokuTenkan":
      return {
        handle: `iIchimoku(_Symbol, TF, ${p}, ${params.period2}, ${params.period3})`,
        buffer: 0,
      };
    case "ichimokuKijun":
      return {
        handle: `iIchimoku(_Symbol, TF, ${p}, ${params.period2}, ${params.period3})`,
        buffer: 1,
      };
    case "ichimokuSpanA":
      return {
        handle: `iIchimoku(_Symbol, TF, ${p}, ${params.period2}, ${params.period3})`,
        buffer: 2,
      };
    case "ichimokuSpanB":
      return {
        handle: `iIchimoku(_Symbol, TF, ${p}, ${params.period2}, ${params.period3})`,
        buffer: 3,
      };
    case "stddev":
      return {
        handle: `iStdDev(_Symbol, TF, ${p}, 0, MODE_SMA, ${price})`,
        buffer: 0,
      };
    case "obv":
      return { handle: `iOBV(_Symbol, TF, ${price})`, buffer: 0 };
    case "mfi":
      return { handle: `iMFI(_Symbol, TF, ${p})`, buffer: 0 };
    case "adLine":
      return { handle: `iAD(_Symbol, TF)`, buffer: 0 };
    case "forceIndex":
      return {
        handle: `iForce(_Symbol, TF, ${p}, MODE_EMA, ${price})`,
        buffer: 0,
      };
    case "awesomeOscillator":
      return { handle: `iAO(_Symbol, TF)`, buffer: 0 };
    default:
      return { handle: null, buffer: 0 };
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
      ...strategy.indicators.map((indicator) =>
        Math.max(
          indicator.period,
          indicator.period2 ?? 0,
          indicator.period3 ?? 0,
        ),
      ),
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

  const unsupported = strategy.indicators.filter(
    (indicator) => indicatorHandle(indicator).handle === null,
  );
  if (unsupported.length > 0) {
    warnings.push(
      `Estos indicadores no se pueden recrear con funciones nativas de MQL5 y el expert no arrancará mientras estén: ${unsupported
        .map((indicator) => indicator.id)
        .join(", ")}. Quítalos o impleméntalos a mano si necesitas exportar esta estrategia.`,
    );
  }

  if (
    strategy.indicators.some(
      (indicator) =>
        indicator.kind === "ichimokuSpanA" ||
        indicator.kind === "ichimokuSpanB",
    )
  ) {
    warnings.push(
      "Las líneas Senkou de Ichimoku se dibujan desplazadas hacia delante en MetaTrader; sus valores pueden no coincidir con el backtest de Oryon.",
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
      const handle = indicatorHandle(indicator);
      if (handle.handle === null) {
        return [
          `   Print("Oryon: el indicador ${indicator.id} (${indicator.kind}) no tiene equivalente nativo en MQL5");`,
          `   return INIT_FAILED;`,
        ].join("\n");
      }
      return [
        `   ArraySetAsSeries(g_${indicator.id}, true);`,
        `   h_${indicator.id} = ${handle.handle};`,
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
    .map((indicator) => {
      const handle = indicatorHandle(indicator);
      return `   if(CopyBuffer(h_${indicator.id}, ${handle.buffer}, 0, 3, g_${indicator.id}) < 3) return false;`;
    })
    .join("\n");

  const canLong = strategy.direction !== "short";
  const canShort = strategy.direction !== "long";

  const description = commentText(strategy.description);
  const name = commentText(strategy.name, 80);

  const stopDefault = strategy.risk.stopLossPct ?? 0;
  const targetDefault = strategy.risk.takeProfitPct ?? 0;
  const barsDefault = strategy.risk.maxBarsInTrade ?? 0;

  const stopMode =
    strategy.risk.stopLossMode === "atr"
      ? "ORYON_ATR"
      : strategy.risk.stopLossMode === "swing"
        ? "ORYON_SWING"
        : strategy.risk.stopLossMode === "none"
          ? "ORYON_NONE"
          : "ORYON_PERCENT";
  const targetMode =
    strategy.risk.takeProfitMode === "atr"
      ? "ORYON_ATR"
      : strategy.risk.takeProfitMode === "swing"
        ? "ORYON_SWING"
        : strategy.risk.takeProfitMode === "none"
          ? "ORYON_NONE"
          : "ORYON_PERCENT";
  const trailingMode =
    strategy.risk.trailingMode === "percent"
      ? "ORYON_TRAIL_PERCENT"
      : strategy.risk.trailingMode === "atr"
        ? "ORYON_TRAIL_ATR"
        : "ORYON_TRAIL_NONE";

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

enum ENUM_ORYON_EXIT
{
   ORYON_PERCENT = 0,   // Porcentaje del precio
   ORYON_ATR     = 1,   // Múltiplo de ATR
   ORYON_SWING   = 2,   // Detrás del último swing
   ORYON_NONE    = 3    // Sin stop / sin objetivo
};

enum ENUM_ORYON_TRAIL
{
   ORYON_TRAIL_NONE    = 0,   // Sin trailing
   ORYON_TRAIL_PERCENT = 1,   // Porcentaje
   ORYON_TRAIL_ATR     = 2    // Múltiplo de ATR
};

enum ENUM_ORYON_SIZING
{
   ORYON_EQUITY = 0,   // % fijo del equity
   ORYON_RISK   = 1    // Riesgo real hasta el stop
};

input ENUM_ORYON_SIZING InpSizingMode = ${strategy.risk.sizingMode === "riskPct" ? "ORYON_RISK" : "ORYON_EQUITY"}; // Tamaño de posición
input double InpRiskPercent    = ${mqlNumber(strategy.risk.positionSizePct)};   // % del equity por operación (modo equity)
input double InpRiskPerTradePct = ${mqlNumber(strategy.risk.riskPerTradePct ?? 1)};   // % del equity arriesgado (modo riesgo)
input double InpMaxLeverage    = ${mqlNumber(strategy.risk.maxLeverage ?? 1)};   // Apalancamiento máximo (modo riesgo)
input ENUM_ORYON_EXIT InpStopMode = ${stopMode}; // Patrón del stop
input double InpStopLossPct    = ${mqlNumber(stopDefault)};   // Stop en % (reserva y modo porcentaje)
input int    InpStopAtrPeriod  = ${strategy.risk.stopLossAtrPeriod};      // Periodo ATR del stop
input double InpStopAtrMultiple = ${mqlNumber(strategy.risk.stopLossAtrMultiple)};   // Múltiplo ATR del stop
input int    InpStopLookback   = ${strategy.risk.stopLossLookback};      // Velas del swing del stop
input double InpStopBufferPct  = ${mqlNumber(strategy.risk.stopLossBufferPct)};   // Margen del swing del stop (%)
input ENUM_ORYON_EXIT InpTargetMode = ${targetMode}; // Patrón del objetivo
input double InpTakeProfitPct  = ${mqlNumber(targetDefault)};   // Objetivo en % (reserva y modo porcentaje)
input int    InpTargetAtrPeriod = ${strategy.risk.takeProfitAtrPeriod};      // Periodo ATR del objetivo
input double InpTargetAtrMultiple = ${mqlNumber(strategy.risk.takeProfitAtrMultiple)};   // Múltiplo ATR del objetivo
input int    InpTargetLookback = ${strategy.risk.takeProfitLookback};      // Velas del swing del objetivo
input double InpTargetBufferPct = ${mqlNumber(strategy.risk.takeProfitBufferPct)};   // Margen del swing del objetivo (%)
input ENUM_ORYON_TRAIL InpTrailingMode = ${trailingMode}; // Trailing stop
input double InpTrailingPct    = ${mqlNumber(strategy.risk.trailingPct)};   // Trailing por porcentaje
input int    InpTrailingAtrPeriod = ${strategy.risk.trailingAtrPeriod};      // Periodo ATR del trailing
input double InpTrailingAtrMultiple = ${mqlNumber(strategy.risk.trailingAtrMultiple)};   // Múltiplo ATR del trailing
input double InpTrailingActivationPct = ${mqlNumber(strategy.risk.trailingActivationPct)};   // % a favor antes de arrastrar
input bool   InpBreakeven      = ${strategy.risk.breakevenEnabled ? "true" : "false"};      // Mover el stop a la entrada
input double InpBreakevenTriggerPct = ${mqlNumber(strategy.risk.breakevenTriggerPct)};   // % a favor para breakeven
input double InpBreakevenOffsetPct = ${mqlNumber(strategy.risk.breakevenOffsetPct)};   // Margen del breakeven (%)
input ENUM_ORYON_TRAIL InpTrailingTpMode = ${strategy.risk.trailingTakeProfitMode === "percent" ? "ORYON_TRAIL_PERCENT" : strategy.risk.trailingTakeProfitMode === "atr" ? "ORYON_TRAIL_ATR" : "ORYON_TRAIL_NONE"}; // Trailing del objetivo
input double InpTrailingTpPct    = ${mqlNumber(strategy.risk.trailingTakeProfitPct)};   // Distancia del trailing del objetivo (%)
input int    InpTrailingTpAtrPeriod = ${strategy.risk.trailingTakeProfitAtrPeriod};      // Periodo ATR del trailing del objetivo
input double InpTrailingTpAtrMultiple = ${mqlNumber(strategy.risk.trailingTakeProfitAtrMultiple)};   // Múltiplo ATR del trailing del objetivo
input double InpTrailingTpActivationPct = ${mqlNumber(strategy.risk.trailingTakeProfitActivationPct)};   // % a favor antes de arrastrar el objetivo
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
double OryonAtr(int period, int shift)
{
   if(period < 1) period = 14;
   if(shift < 0) shift = 0;
   double sum = 0.0;
   for(int i = 0; i < period; i++)
   {
      double high = iHigh(_Symbol, TF, shift + i);
      double low = iLow(_Symbol, TF, shift + i);
      double prevClose = iClose(_Symbol, TF, shift + i + 1);
      if(high <= 0.0 || low <= 0.0 || prevClose <= 0.0) return 0.0;
      double tr = high - low;
      tr = MathMax(tr, MathAbs(high - prevClose));
      tr = MathMax(tr, MathAbs(low - prevClose));
      sum += tr;
   }
   return sum / period;
}

//+------------------------------------------------------------------+
double OryonSwingLevel(bool isLong, int lookback, int shift)
{
   if(lookback < 2) lookback = 2;
   double level = 0.0;
   for(int i = 0; i < lookback; i++)
   {
      double value = isLong ? iLow(_Symbol, TF, shift + i)
                            : iHigh(_Symbol, TF, shift + i);
      if(value <= 0.0) continue;
      if(level <= 0.0) level = value;
      else level = isLong ? MathMin(level, value) : MathMax(level, value);
   }
   return level;
}

//+------------------------------------------------------------------+
double OryonStopPrice(bool isLong, double price)
{
   double stop = 0.0;
   if(InpStopMode == ORYON_PERCENT && InpStopLossPct > 0.0)
      stop = isLong ? price * (1.0 - InpStopLossPct / 100.0)
                    : price * (1.0 + InpStopLossPct / 100.0);
   else if(InpStopMode == ORYON_ATR)
   {
      double atr = OryonAtr(InpStopAtrPeriod, 1);
      if(atr > 0.0)
         stop = isLong ? price - atr * InpStopAtrMultiple
                       : price + atr * InpStopAtrMultiple;
   }
   else if(InpStopMode == ORYON_SWING)
   {
      double level = OryonSwingLevel(isLong, InpStopLookback, 1);
      if(level > 0.0)
         stop = isLong ? level * (1.0 - InpStopBufferPct / 100.0)
                       : level * (1.0 + InpStopBufferPct / 100.0);
   }

   // Si el patrón no dio un precio válido, el porcentaje hace de reserva.
   if(stop <= 0.0 || (isLong && stop >= price) || (!isLong && stop <= price))
   {
      if(InpStopLossPct > 0.0)
         stop = isLong ? price * (1.0 - InpStopLossPct / 100.0)
                       : price * (1.0 + InpStopLossPct / 100.0);
      else
         stop = 0.0;
   }
   return stop > 0.0 ? NormalizeDouble(stop, _Digits) : 0.0;
}

//+------------------------------------------------------------------+
double OryonTargetPrice(bool isLong, double price)
{
   double target = 0.0;
   if(InpTargetMode == ORYON_PERCENT && InpTakeProfitPct > 0.0)
      target = isLong ? price * (1.0 + InpTakeProfitPct / 100.0)
                      : price * (1.0 - InpTakeProfitPct / 100.0);
   else if(InpTargetMode == ORYON_ATR)
   {
      double atr = OryonAtr(InpTargetAtrPeriod, 1);
      if(atr > 0.0)
         target = isLong ? price + atr * InpTargetAtrMultiple
                         : price - atr * InpTargetAtrMultiple;
   }
   else if(InpTargetMode == ORYON_SWING)
   {
      double level = OryonSwingLevel(!isLong, InpTargetLookback, 1);
      if(level > 0.0)
         target = isLong ? level * (1.0 - InpTargetBufferPct / 100.0)
                         : level * (1.0 + InpTargetBufferPct / 100.0);
   }

   if(target <= 0.0 || (isLong && target <= price) || (!isLong && target >= price))
   {
      if(InpTakeProfitPct > 0.0)
         target = isLong ? price * (1.0 + InpTakeProfitPct / 100.0)
                         : price * (1.0 - InpTakeProfitPct / 100.0);
      else
         target = 0.0;
   }
   return target > 0.0 ? NormalizeDouble(target, _Digits) : 0.0;
}

//+------------------------------------------------------------------+
void OpenTrade(bool isLong)
{
   double price = isLong
      ? SymbolInfoDouble(_Symbol, SYMBOL_ASK)
      : SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double contract = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   if(price <= 0.0 || contract <= 0.0) return;

   double sl = OryonStopPrice(isLong, price);
   double tp = OryonTargetPrice(isLong, price);

   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   double notional = equity * InpRiskPercent / 100.0;
   if(InpSizingMode == ORYON_RISK && sl > 0.0)
   {
      double stopDistance = MathAbs(price - sl);
      if(stopDistance > 0.0)
      {
         double riskMoney = equity * InpRiskPerTradePct / 100.0;
         notional = riskMoney * price / stopDistance;
         double cap = equity * InpMaxLeverage;
         if(notional > cap) notional = cap;
      }
   }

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
void ManageStop()
{
   if(InpTrailingMode == ORYON_TRAIL_NONE && !InpBreakeven && InpTrailingTpMode == ORYON_TRAIL_NONE) return;
   if(!SelectMyPosition()) return;

   bool isLong = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;
   double entry = PositionGetDouble(POSITION_PRICE_OPEN);
   double currentSl = PositionGetDouble(POSITION_SL);
   double currentTp = PositionGetDouble(POSITION_TP);
   double price = isLong ? SymbolInfoDouble(_Symbol, SYMBOL_BID)
                         : SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   if(entry <= 0.0 || price <= 0.0) return;

   datetime opened = (datetime)PositionGetInteger(POSITION_TIME);
   int entryShift = iBarShift(_Symbol, TF, opened, false);
   if(entryShift < 1) entryShift = 1;

   double best = entry;
   for(int i = entryShift; i >= 1; i--)
   {
      double close = iClose(_Symbol, TF, i);
      if(close <= 0.0) continue;
      best = isLong ? MathMax(best, close) : MathMin(best, close);
   }

   double moved = isLong ? (best - entry) / entry * 100.0
                         : (entry - best) / entry * 100.0;
   double candidate = 0.0;

   if(InpBreakeven && moved >= InpBreakevenTriggerPct)
      candidate = isLong ? entry * (1.0 + InpBreakevenOffsetPct / 100.0)
                         : entry * (1.0 - InpBreakevenOffsetPct / 100.0);

   if(InpTrailingMode != ORYON_TRAIL_NONE &&
      (InpTrailingActivationPct <= 0.0 || moved >= InpTrailingActivationPct))
   {
      double trail = 0.0;
      if(InpTrailingMode == ORYON_TRAIL_PERCENT && InpTrailingPct > 0.0)
         trail = isLong ? best * (1.0 - InpTrailingPct / 100.0)
                        : best * (1.0 + InpTrailingPct / 100.0);
      else if(InpTrailingMode == ORYON_TRAIL_ATR)
      {
         double atr = OryonAtr(InpTrailingAtrPeriod, 1);
         if(atr > 0.0)
            trail = isLong ? best - atr * InpTrailingAtrMultiple
                           : best + atr * InpTrailingAtrMultiple;
      }
      if(trail > 0.0)
         candidate = candidate <= 0.0 ? trail
            : (isLong ? MathMax(candidate, trail) : MathMin(candidate, trail));
   }

   // Trailing del objetivo: lo aleja a favor, nunca lo acerca.
   double target = currentTp;
   if(InpTrailingTpMode != ORYON_TRAIL_NONE &&
      (InpTrailingTpActivationPct <= 0.0 || moved >= InpTrailingTpActivationPct))
   {
      double tpTrail = 0.0;
      if(InpTrailingTpMode == ORYON_TRAIL_PERCENT && InpTrailingTpPct > 0.0)
         tpTrail = isLong ? best * (1.0 + InpTrailingTpPct / 100.0)
                          : best * (1.0 - InpTrailingTpPct / 100.0);
      else if(InpTrailingTpMode == ORYON_TRAIL_ATR)
      {
         double atrTp = OryonAtr(InpTrailingTpAtrPeriod, 1);
         if(atrTp > 0.0)
            tpTrail = isLong ? best + atrTp * InpTrailingTpAtrMultiple
                             : best - atrTp * InpTrailingTpAtrMultiple;
      }
      if(tpTrail > 0.0)
      {
         bool betterTp = currentTp <= 0.0 ||
            (isLong ? tpTrail > currentTp : tpTrail < currentTp);
         if(betterTp) target = NormalizeDouble(tpTrail, _Digits);
      }
   }

   double stop = currentSl;
   if(candidate > 0.0)
   {
      bool tighter = currentSl <= 0.0 ||
         (isLong ? candidate > currentSl : candidate < currentSl);
      bool validSide = isLong ? candidate < price : candidate > price;
      if(tighter && validSide)
         stop = NormalizeDouble(candidate, _Digits);
   }

   bool changed = (stop != currentSl && stop > 0.0) || (target != currentTp && target > 0.0);
   if(!changed) return;

   double finalStop = stop > 0.0 ? stop : currentSl;
   double finalTp = target > 0.0 ? target : currentTp;
   if(!trade.PositionModify(_Symbol, finalStop, finalTp))
      Print("Oryon: no se pudo arrastrar stop/objetivo: ", trade.ResultComment());
}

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

   if(SelectMyPosition())
      ManageStop();
   else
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
