import { describe, expect, it } from "vitest";
import { buildArticleStrategy } from "@/lib/seo/article-strategy";
import {
  BLOG,
  COMPARISONS,
  MARKETS,
  TIMEFRAMES,
  TYPES,
} from "@/lib/seo/content";
import { validateStrategy } from "@/lib/strategy/schema";

describe("estrategia de los artículos de /aprender", () => {
  it("adapta el mercado forex y cripto", () => {
    const forex = buildArticleStrategy(
      MARKETS.find((article) => article.slug === "forex")!,
    );
    expect(forex.market).toBe("forex");
    expect(forex.symbol).toBe("EURUSD");

    const crypto = buildArticleStrategy(
      MARKETS.find((article) => article.slug === "cripto")!,
    );
    expect(crypto.market).toBe("crypto");
    expect(crypto.symbol).toBe("BTCUSD");
  });

  it("aplica la temporalidad del artículo", () => {
    const five = buildArticleStrategy(
      TIMEFRAMES.find((article) => article.slug === "5m")!,
    );
    expect(five.timeframe).toBe("5m");
    expect(five.market).toBe("crypto");
    expect(five.symbol).toBe("BTCUSD");
  });

  it("elige un preset coherente con el tipo de estrategia", () => {
    const reversion = buildArticleStrategy(
      TYPES.find((article) => article.slug === "reversion")!,
    );
    expect(reversion.indicators.some((indicator) => indicator.kind === "rsi"))
      .toBe(true);

    const breakout = buildArticleStrategy(
      TYPES.find((article) => article.slug === "ruptura")!,
    );
    expect(
      breakout.entry.long?.conditions.some(
        (condition) =>
          "left" in condition && condition.left.type === "pattern",
      ),
    ).toBe(true);
  });

  it("genera una estrategia válida para todos los artículos", () => {
    for (const article of [
      ...MARKETS,
      ...TIMEFRAMES,
      ...TYPES,
      ...COMPARISONS,
      ...BLOG,
    ]) {
      const strategy = buildArticleStrategy(article);
      expect(validateStrategy(strategy).ok, article.slug).toBe(true);
      expect(strategy.name.length).toBeGreaterThan(0);
    }
  });
});
