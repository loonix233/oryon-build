import type { SeoArticle } from "@/lib/seo/content";
import {
  breakoutStrategy,
  cloneStrategy,
  emaCrossStrategy,
  engulfingTrendStrategy,
  rsiMeanReversionStrategy,
  strategyPresets,
} from "@/lib/strategy/presets";
import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

const TIMEFRAMES = new Set(["1m", "5m", "15m", "1h", "4h", "1d"]);

/**
 * Convierte un artículo de /aprender en una estrategia de partida para el
 * laboratorio. No pretende ser la estrategia definitiva: elige un preset
 * coherente con el mercado o el tipo y ajusta símbolo y temporalidad para
 * que el usuario pueda ejecutar un backtest real de inmediato.
 */
export function buildArticleStrategy(article: SeoArticle): Strategy {
  let base = emaCrossStrategy;

  if (article.kind === "mercado") {
    base = article.slug === "forex" ? rsiMeanReversionStrategy : emaCrossStrategy;
  } else if (article.kind === "tipo") {
    if (article.slug === "reversion") {
      base = rsiMeanReversionStrategy;
    } else if (article.slug === "ruptura" || article.slug === "volatilidad") {
      base = breakoutStrategy;
    } else if (article.slug === "tendencia") {
      base = engulfingTrendStrategy;
    } else if (article.slug === "scalping") {
      base = rsiMeanReversionStrategy;
    } else if (article.slug === "swing") {
      base = emaCrossStrategy;
    }
  }

  const strategy = cloneStrategy(base);
  strategy.name = article.title.slice(0, 80);
  strategy.description = article.description.slice(0, 500);

  if (article.kind === "temporalidad" && TIMEFRAMES.has(article.slug)) {
    strategy.timeframe = article.slug as Strategy["timeframe"];
    strategy.market = "crypto";
    strategy.symbol = "BTCUSD";
  }

  if (article.slug === "scalping") {
    strategy.timeframe = "5m";
    strategy.market = "crypto";
    strategy.symbol = "BTCUSD";
  } else if (article.slug === "swing") {
    strategy.timeframe = "4h";
    strategy.market = "crypto";
    strategy.symbol = "BTCUSD";
  }

  const validation = validateStrategy(strategy);
  if (validation.ok) return validation.strategy;

  const fallback = cloneStrategy(strategyPresets[0]);
  fallback.name = article.title.slice(0, 80);
  fallback.description = article.description.slice(0, 500);
  const fallbackValidation = validateStrategy(fallback);
  return fallbackValidation.ok ? fallbackValidation.strategy : fallback;
}
