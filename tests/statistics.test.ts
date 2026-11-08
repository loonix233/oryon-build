import { describe, expect, it } from "vitest";
import {
  deflatedSharpeRatio,
  expectedMaxSharpe,
  normalCdf,
  normalQuantile,
  probabilisticSharpeRatio,
  returnMoments,
} from "@/lib/backtest/statistics";

describe("estadística del backtest", () => {
  it("la CDF normal da los valores esperados", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 4);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it("la inversa de la normal recupera el cuantil", () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 6);
    expect(normalQuantile(0.975)).toBeCloseTo(1.96, 2);
    expect(normalQuantile(0.025)).toBeCloseTo(-1.96, 2);
  });

  it("calcula momentos de una serie", () => {
    const moments = returnMoments([
      0.01, -0.005, 0.02, 0.0, -0.01, 0.015, -0.002, 0.004,
    ]);

    expect(moments).not.toBeNull();
    expect(moments?.samples).toBe(8);
    expect(moments?.deviation).toBeGreaterThan(0);
  });

  it("PSR sube con una muestra más larga y Sharpe positivo", () => {
    const base = {
      sharpePerBar: 0.05,
      skewness: 0,
      kurtosis: 3,
    };

    const short = probabilisticSharpeRatio({ ...base, samples: 50 }, 0);
    const long = probabilisticSharpeRatio({ ...base, samples: 1_000 }, 0);

    expect(short).not.toBeNull();
    expect(long).not.toBeNull();
    expect(long!).toBeGreaterThan(short!);
    expect(long!).toBeGreaterThan(0.5);
  });

  it("PSR baja si el Sharpe es negativo", () => {
    const psr = probabilisticSharpeRatio(
      {
        sharpePerBar: -0.05,
        samples: 1_000,
        skewness: 0,
        kurtosis: 3,
      },
      0,
    );

    expect(psr).not.toBeNull();
    expect(psr!).toBeLessThan(0.5);
  });

  it("el Sharpe esperado por azar crece con el número de pruebas", () => {
    expect(expectedMaxSharpe(1)).toBe(0);
    expect(expectedMaxSharpe(10)).toBeGreaterThan(0);
    expect(expectedMaxSharpe(100)).toBeGreaterThan(expectedMaxSharpe(10));
  });

  it("el DSR castiga más cuando se han probado más configuraciones", () => {
    const input = {
      sharpePerBar: 0.05,
      samples: 1_000,
      skewness: 0,
      kurtosis: 3,
    };

    const oneTrial = deflatedSharpeRatio({ ...input, trials: 1 });
    const manyTrials = deflatedSharpeRatio({ ...input, trials: 500 });

    expect(oneTrial).not.toBeNull();
    expect(manyTrials).not.toBeNull();
    expect(manyTrials!).toBeLessThan(oneTrial!);
  });
});
