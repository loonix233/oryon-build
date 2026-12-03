import { describe, expect, it } from "vitest";
import { DEFAULT_RISK, type Strategy } from "@/lib/strategy/schema";
import { exportToMql5 } from "@/lib/strategy/mql5";
import {
  coerceTesterReport,
  defaultTesterParams,
  normalizeTesterParams,
  parseReportNumber,
  parseTesterReport,
  TESTER_PERIOD,
} from "@/lib/strategy/tester";

const REPORT = `<!DOCTYPE html><html><body>
<div align="center"><div style="font: 10pt Tahoma"><b>MetaQuotes-Demo (Build 6294)</b></div></div>
<table>
<tr><td colspan="3">Experto:</td><td><b>Oryon</b></td></tr>
<tr><td colspan="3">Símbolo:</td><td><b>EURUSD</b></td></tr>
<tr><td colspan="3">Período:</td><td><b>H1 (2026.09.01 - 2026.10.01)</b></td></tr>
<tr><td colspan="3">Divisa:</td><td><b>USD</b></td></tr>
<tr><td colspan="3">Depósito inicial:</td><td><b>10 000.00</b></td></tr>
<tr><td colspan="3">Calidad del historial:</td><td><b>100%</b></td></tr>
<tr><td colspan="3">Barras:</td><td><b>528</b></td><td colspan="3">Ticks:</td><td><b>125450</b></td></tr>
<tr><td colspan="3">Beneficio Neto:</td><td><b>-273.52</b></td></tr>
<tr><td colspan="3">Beneficio Bruto:</td><td><b>1.00</b></td></tr>
<tr><td colspan="3">Pérdidas Brutas:</td><td><b>-274.52</b></td></tr>
<tr><td colspan="3">Factor de Beneficio:</td><td><b>0.00</b></td></tr>
<tr><td colspan="3">Beneficio Esperado:</td><td><b>-91.17</b></td></tr>
<tr><td colspan="3">Factor de Recuperación:</td><td><b>-0.85</b></td></tr>
<tr><td colspan="3">Ratio de Sharpe:</td><td><b>-0.29</b></td></tr>
<tr><td colspan="3">Reducción máxima del balance:</td><td><b>274.52 (2.74%)</b></td></tr>
<tr><td colspan="3">Total de operaciones ejecutadas:</td><td><b>3</b></td></tr>
<tr><td colspan="3">Posiciones rentables (% del total):</td><td><b>1 (33.33%)</b></td></tr>
</table></body></html>`;

const strategy: Strategy = {
  schemaVersion: 1,
  name: "Prueba",
  description: "",
  market: "forex",
  symbol: "EURUSD",
  timeframe: "1h",
  direction: "long",
  reverseOnOpposite: false,
  indicators: [],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "price", field: "close" },
          op: "gt",
          right: { type: "constant", value: 0 },
        },
      ],
    },
    short: null,
  },
  exit: { long: null, short: null },
  risk: { ...DEFAULT_RISK },
  costs: { spreadPct: 0, commissionPct: 0, slippagePct: 0 },
};

describe("informe del Strategy Tester", () => {
  it("lee las métricas del informe en español", () => {
    const report = parseTesterReport(REPORT);

    expect(report.account).toContain("MetaQuotes-Demo");
    expect(report.symbol).toBe("EURUSD");
    expect(report.timeframe).toBe("H1");
    expect(report.fromDate).toBe("2026-09-01");
    expect(report.toDate).toBe("2026-10-01");
    expect(report.initialDeposit).toBe(10_000);
    expect(report.netProfit).toBeCloseTo(-273.52, 8);
    expect(report.netProfitPct).toBeCloseTo(-2.7352, 6);
    expect(report.maxDrawdown).toBeCloseTo(274.52, 8);
    expect(report.maxDrawdownPct).toBeCloseTo(2.74, 8);
    expect(report.totalTrades).toBe(3);
    expect(report.profitableTrades).toBe(1);
    expect(report.winRatePct).toBeCloseTo(33.33, 8);
    expect(report.historyQuality).toBe(100);
    expect(report.bars).toBe(528);
    expect(report.ticks).toBe(125_450);
  });

  it("convierte números con espacios y porcentajes", () => {
    expect(parseReportNumber("10 000.00")).toBe(10_000);
    expect(parseReportNumber("-2.74%")).toBe(-2.74);
    expect(parseReportNumber("1 (33.33%)")).toBe(1);
    expect(parseReportNumber("—")).toBe(0);
  });

  it("acepta el informe en inglés", () => {
    const english = REPORT.replace("Beneficio Neto", "Total Net Profit")
      .replace("Total de operaciones ejecutadas", "Total Trades")
      .replace("Símbolo", "Symbol")
      .replace("Período", "Period");
    const report = parseTesterReport(english);
    expect(report.netProfit).toBeCloseTo(-273.52, 8);
    expect(report.totalTrades).toBe(3);
    expect(report.symbol).toBe("EURUSD");
  });

  it("rechaza un informe sin símbolo", () => {
    expect(coerceTesterReport({ netProfit: 1 })).toBeNull();
    expect(coerceTesterReport({ symbol: "EURUSD", netProfit: 12 })).toMatchObject({
      symbol: "EURUSD",
      netProfit: 12,
    });
  });
});

describe("parámetros de la prueba", () => {
  it("usa el símbolo y el periodo de la estrategia", () => {
    const params = defaultTesterParams(strategy, new Date("2026-10-30T12:00:00Z"));
    expect(params.symbol).toBe("EURUSD");
    expect(params.timeframe).toBe("1h");
    expect(params.toDate).toBe("2026-10-30");
    expect(params.fromDate).toBe("2026-04-30");
  });

  it("normaliza lo que llega del navegador", () => {
    const params = normalizeTesterParams(
      {
        symbol: "xauusd",
        fromDate: "2026-10-01",
        toDate: "2026-09-01",
        deposit: 5_000,
        model: "realTicks",
      },
      strategy,
    );
    expect(params.symbol).toBe("XAUUSD");
    expect(params.fromDate).toBe("2026-09-01");
    expect(params.toDate).toBe("2026-10-01");
    expect(params.deposit).toBe(5_000);
    expect(params.model).toBe("realTicks");
  });

  it("acepta una temporalidad distinta a la de la estrategia", () => {
    const params = normalizeTesterParams({ timeframe: "5m" }, strategy);
    expect(params.timeframe).toBe("5m");
  });

  it("genera el EA con la temporalidad elegida, no con la de la estrategia", () => {
    const code = exportToMql5({
      ...strategy,
      timeframe: "5m",
    }).code;
    expect(code).toContain("PERIOD_M5");
    expect(code).not.toContain("PERIOD_H1");
  });

  it("escribe el periodo del .ini con el código exacto de MT5", () => {
    expect(TESTER_PERIOD["1m"]).toBe("M1");
    expect(TESTER_PERIOD["5m"]).toBe("M5");
    expect(TESTER_PERIOD["15m"]).toBe("M15");
    expect(TESTER_PERIOD["1h"]).toBe("H1");
    expect(TESTER_PERIOD["4h"]).toBe("H4");
    expect(TESTER_PERIOD["1d"]).toBe("D1");
  });
});
