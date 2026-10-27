import { describe, expect, it } from "vitest";
import {
  decodeEntities,
  parseMoney,
  parseNumber,
  parseSignalsPage,
} from "@/lib/copy/parse";
import {
  isCandidate,
  rejectionReasons,
  riskLevel,
  signalScore,
  type SignalMetrics,
} from "@/lib/copy/score";

const ROW = `
<div class="row signal">
  <div class="col-num" title="Ranking">1</div>
  <div class="col-chart">
    <div class="signal-chart">
      <a class="signal-avatar"
         href="https://www.mql5.com/es/signals/2304847"
         title="MSC SuperGold Pro&#x27; de Bui Huy Dat">
        <span class="name">MSC SuperGold Pro</span>
        <span class="ico_state real bg" title="Cuenta real"></span>
      </a>
    </div>
  </div>
  <div class="col-price">
    <span title="1.67 USD al día"><span class="price-value">50 USD</span> al mes</span>
  </div>
  <div class="col-growth blue" title="Beneficio al mes: -28%">16&nbsp;916%</div>
  <div class="col-subscribers">16</div>
  <div class="col-facilities">72K<br> <span>USD</span></div>
  <div class="col-balance">655<br> <span>USD</span></div>
  <div class="col-weeks">101</div>
  <div class="col-experts">96%</div>
  <div class="col-trades">3&nbsp;042</div>
  <div class="col-plus">76%</div>
  <div class="col-activity">9%</div>
  <div class="col-pf">1.82</div>
  <div class="col-ep">1.82<br> <span>USD</span></div>
  <div class="col-drawdown red">53%</div>
  <div class="col-leverage">1:500</div>
</div>
`;

const GOOD: SignalMetrics = {
  monthlyPct: 4,
  growthPct: 600,
  profitFactor: 1.8,
  weeks: 120,
  trades: 1200,
  winPct: 65,
  activityPct: 60,
  drawdownPct: 12,
  subscribers: 80,
};

describe("lectura del catálogo de MQL5", () => {
  it("lee una fila con separadores de miles y entidades HTML", () => {
    const [signal] = parseSignalsPage(ROW);

    expect(signal.id).toBe("2304847");
    expect(signal.name).toBe("MSC SuperGold Pro");
    expect(signal.author).toBe("Bui Huy Dat");
    expect(signal.growthPct).toBe(16916);
    expect(signal.monthlyPct).toBe(-28);
    expect(signal.trades).toBe(3042);
    expect(signal.subscribers).toBe(16);
    expect(signal.fundsUsd).toBe(72000);
    expect(signal.priceUsd).toBe(50);
    expect(signal.drawdownPct).toBe(53);
    expect(signal.profitFactor).toBe(1.82);
    expect(signal.leverage).toBe("1:500");
    expect(signal.realAccount).toBe(true);
  });

  it("tolera páginas sin filas", () => {
    expect(parseSignalsPage("<html><body>sin señales</body></html>")).toEqual([]);
  });

  it("convierte importes abreviados y entidades", () => {
    expect(parseMoney("1.2K USD")).toBe(1200);
    expect(parseMoney("452K")).toBe(452000);
    expect(parseMoney("0 USD")).toBe(0);
    expect(parseNumber("2,5%")).toBe(2.5);
    expect(parseNumber("—")).toBe(0);
    expect(decodeEntities("Daniel&#x27;s")).toBe("Daniel's");
  });
});

describe("puntuación de señales", () => {
  it("premia el drawdown bajo frente a uno alto con el mismo retorno", () => {
    const risky = signalScore({ ...GOOD, drawdownPct: 45 });
    const calm = signalScore(GOOD);

    expect(calm).toBeGreaterThan(risky);
    expect(calm).toBeLessThanOrEqual(100);
    expect(risky).toBeGreaterThanOrEqual(0);
  });

  it("hunde a una señal que pierde dinero este mes aunque creciera mucho", () => {
    const score = signalScore({ ...GOOD, monthlyPct: -28, growthPct: 16916 });
    expect(score).toBeLessThan(signalScore(GOOD) - 20);
  });

  it("clasifica el riesgo por drawdown y rentabilidad", () => {
    expect(riskLevel({ ...GOOD, drawdownPct: 8, monthlyPct: 3, weeks: 80 })).toBe(
      "bajo",
    );
    expect(riskLevel({ ...GOOD, drawdownPct: 20, weeks: 80 })).toBe("medio");
    expect(riskLevel({ ...GOOD, drawdownPct: 35, weeks: 80 })).toBe("alto");
    expect(riskLevel({ ...GOOD, drawdownPct: 55, weeks: 80 })).toBe("extremo");
  });

  it("exige historial, muestra y ratio mínimo", () => {
    expect(isCandidate(GOOD)).toBe(true);
    expect(isCandidate({ ...GOOD, monthlyPct: 0 })).toBe(false);
    expect(isCandidate({ ...GOOD, weeks: 4 })).toBe(false);
    expect(isCandidate({ ...GOOD, drawdownPct: 60 })).toBe(false);

    expect(rejectionReasons({ ...GOOD, monthlyPct: -1 })[0]).toContain(
      "pierde dinero",
    );
  });
});
