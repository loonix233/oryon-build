import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A-03: el dinero que Oryon guarda o mueve va en Decimal; los porcentajes,
 * ratios y datos que llegan de fuera (mensajes, IA, informes de MT5, catálogo
 * de señales) se quedan en Float.
 *
 * El test congela la lista de Float: si alguien añade un campo Float nuevo,
 * falla y obliga a decidir si es dinero (Decimal) o una métrica (añadir aquí).
 */
const MONEY_AT_REST = [
  "LiveOrder.volume",
  "LiveOrder.entryPrice",
  "LiveOrder.exitPrice",
  "LiveOrder.sl",
  "LiveOrder.tp",
  "LiveOrder.pnl",
  "LiveSnapshot.equity",
  "LiveSnapshot.balance",
  "LiveSnapshot.openPnl",
  "MirrorOrder.volume",
  "ExecutionSample.requestedPrice",
  "ExecutionSample.filledPrice",
  "ExecutionSample.volume",
  "ExecutionSample.spread",
  "PriceAlert.entry",
  "PriceAlert.takeProfit",
  "PriceAlert.stopLoss",
  "PriceAlert.lastPrice",
];

/**
 * Datos externos: precios que llegan de un mensaje o de una propuesta de IA y
 * las cifras del informe de MT5 o del catálogo de señales. No son un libro
 * contable y se usan para mostrar, comparar o sugerir, no para sumar saldos.
 */
const FLOAT_EXTERNAL = [
  "AiProposal.entry",
  "AiProposal.exitPct",
  "AiProposal.exitPrice",
  "AiProposal.lastClose",
  "AiProposal.stop",
  "AiProposal.target",
  "CopySignal.balanceUsd",
  "CopySignal.fundsUsd",
  "CopySignal.payoffUsd",
  "CopySignal.priceUsd",
  "Signal.entry",
  "Signal.sl",
  "Signal.tp",
  "TesterRun.expectedPayoff",
  "TesterRun.grossLoss",
  "TesterRun.grossProfit",
  "TesterRun.historyQuality",
  "TesterRun.initialDeposit",
  "TesterRun.maxDrawdown",
  "TesterRun.netProfit",
  "TesterRun.profitFactor",
  "TesterRun.recoveryFactor",
  "TesterRun.sharpeRatio",
];

/** Porcentajes, ratios, confianza y umbrales: siempre métricas, nunca saldos. */
const FLOAT_ANALYTICS = [
  "BacktestRun.maxDrawdownPct",
  "BacktestRun.netProfitPct",
  "BacktestRun.winRatePct",
  "CopyRiskSetting.lastBasketLossPct",
  "CopyRiskSetting.maxBasketLossPct",
  "CopyRiskSetting.maxCorrelation",
  "CopySignal.activityPct",
  "CopySignal.drawdownPct",
  "CopySignal.expertsPct",
  "CopySignal.growthPct",
  "CopySignal.monthlyPct",
  "CopySignal.profitFactor",
  "CopySignal.score",
  "CopySignal.winPct",
  "CopySignalSnapshot.drawdownPct",
  "CopySignalSnapshot.growthPct",
  "CopySignalSnapshot.monthlyPct",
  "Deployment.maxDailyLossPct",
  "Deployment.riskPct",
  // Volumen configurado por el usuario: es una cantidad, no un importe.
  "Deployment.fixedLots",
  // Múltiplo de riesgo para cerrar: es una configuración, no dinero.
  "Deployment.closeAtR",
  "Deployment.stopLossX",
  "MirrorLink.maxDailyLossPct",
  "MirrorLink.riskPct",
  "RemoteBot.maxDailyLossPct",
  "RemoteBot.riskPct",
  "Signal.confidence",
  "StrategyMonitor.maxDrawdownPct",
  "StrategyMonitor.minNetProfitPct",
  "StrategyMonitor.minWinRatePct",
  "StrategyShare.maxDrawdownPct",
  "StrategyShare.netProfitPct",
  "StrategyShare.score",
  "StrategyShare.sharpe",
  "StrategyShare.winRatePct",
  "TelegramAccount.autoExecuteMinConfidence",
  "TelegramAccount.autoExecuteRiskPct",
  // Presupuesto de tamaño elegido por el usuario (lotes o importe a arriesgar):
  // son umbrales de configuración, no movimientos de dinero registrados.
  "TelegramAccount.autoExecuteLots",
  "TelegramAccount.autoExecuteMoney",
  // Multiplicador de riesgo del TP automático: es un umbral de configuración,
  // no un importe de dinero.
  "TelegramAccount.autoTakeProfitRr",
  "TesterRun.maxDrawdownPct",
  "TesterRun.netProfitPct",
  "TesterRun.winRatePct",
];

const FLOAT_ALLOWED = [...FLOAT_EXTERNAL, ...FLOAT_ANALYTICS];

interface Field {
  model: string;
  name: string;
  type: string;
}

function schemaFields(): Field[] {
  const schema = readFileSync(join(process.cwd(), "prisma", "schema.prisma"), "utf8");
  const fields: Field[] = [];
  let model = "";
  for (const line of schema.split(/\r?\n/)) {
    const start = line.match(/^model (\w+) \{/);
    if (start) {
      model = start[1];
      continue;
    }
    if (line.trim() === "}") {
      model = "";
      continue;
    }
    if (!model) continue;
    const field = line.match(/^\s+(\w+)\s+(Decimal|Float)\??(?:\s|$)/);
    if (field) fields.push({ model, name: field[1], type: field[2] });
  }
  return fields;
}

const fields = schemaFields();
const byName = new Map(fields.map((field) => [`${field.model}.${field.name}`, field.type]));

describe("tipos de dinero (A-03)", () => {
  it("los importes que se guardan o se envían al bróker son Decimal", () => {
    for (const key of MONEY_AT_REST) {
      expect(byName.get(key), `${key} debe ser Decimal`).toBe("Decimal");
    }
  });

  it("los Float son solo métricas o datos externos revisados", () => {
    const floats = fields
      .filter((field) => field.type === "Float")
      .map((field) => `${field.model}.${field.name}`)
      .sort();
    expect(floats).toEqual([...FLOAT_ALLOWED].sort());
  });
});
