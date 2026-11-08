import type { BacktestResult } from "@/lib/backtest/types";

/**
 * Explicación determinista de un backtest, sin IA ni llamadas externas.
 *
 * No sustituye al juicio humano, pero responde a la pregunta que todo el mundo
 * hace al ver una tabla: «¿esto qué significa y de qué debería desconfiar?».
 */
export interface BacktestExplanation {
  tone: "positive" | "caution" | "negative";
  title: string;
  points: string[];
  disclaimer: string;
}

function pct(value: number, digits = 2): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

function num(value: number | null | undefined, digits = 2): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "—"
    : value.toFixed(digits);
}

export function explainBacktest(result: BacktestResult): BacktestExplanation {
  const { metrics, benchmark } = result;
  const points: string[] = [];

  const sampleShort = metrics.barsInTest < 300 || metrics.totalTrades < 20;
  const drawdownHigh = metrics.maxDrawdownPct >= 25;
  const profitFactorLow =
    metrics.profitFactor !== null && metrics.profitFactor < 1.2;
  const psr = metrics.statistics?.probabilisticSharpe ?? null;
  const dsr = metrics.statistics?.deflatedSharpe ?? null;
  const trials = metrics.statistics?.trials ?? 1;

  points.push(
    `La muestra tiene ${metrics.barsInTest.toLocaleString("es-ES")} velas y ${metrics.totalTrades} ${
      metrics.totalTrades === 1 ? "operación cerrada" : "operaciones cerradas"
    }. ${
      sampleShort
        ? "Es poca muestra: trátalo como una hipótesis, no como una conclusión."
        : "El tamaño es razonable para explorar, no para confiar a ciegas."
    }`,
  );

  points.push(
    `Retorno neto ${pct(metrics.netProfitPct)} con un drawdown máximo de ${pct(
      metrics.maxDrawdownPct,
    )}. ${
      drawdownHigh
        ? "El drawdown es alto: necesitas estómago (y tamaño de posición) para aguantarlo."
        : "El drawdown es contenido para esta muestra."
    }`,
  );

  if (benchmark) {
    const difference = metrics.netProfitPct - benchmark.returnPct;
    points.push(
      `Comprar y mantener en la misma muestra habría dado ${pct(
        benchmark.returnPct,
      )} (drawdown ${pct(benchmark.maxDrawdownPct)}). La estrategia queda ${pct(
        difference,
      )} ${
        difference >= 0
          ? "por encima: aporta valor frente a no hacer nada."
          : "por debajo: no compensa el riesgo frente a comprar y mantener."
      }`,
    );
  }

  points.push(
    `Sharpe ${num(metrics.sharpe)} · profit factor ${num(
      metrics.profitFactor,
    )} · win rate ${num(metrics.winRatePct, 1)}%. ${
      profitFactorLow
        ? "Un profit factor bajo deja poco margen para que los costes se lleven la ventaja."
        : "Las métricas de calidad no son alarmantes, pero no garantizan el futuro."
    }`,
  );

  if (psr !== null) {
    points.push(
      `PSR ${(psr * 100).toFixed(1)}%: probabilidad estimada de que el Sharpe real sea positivo. ${
        psr >= 0.95
          ? "La evidencia estadística es razonablemente fuerte."
          : "Todavía hay mucho margen para que sea azar."
      }`,
    );
  }

  if (dsr !== null && trials > 1) {
    points.push(
      `DSR ${(dsr * 100).toFixed(1)}% tras descontar ${trials.toLocaleString(
        "es-ES",
      )} pruebas. ${
        dsr >= 0.95
          ? "Sobrevive al castigo por haber buscado mucho."
          : "Al descontar las pruebas, la ventaja se difumina: cuidado con el sobreajuste."
      }`,
    );
  }

  if (metrics.totalCosts > 0) {
    points.push(
      `Los costes estimados (spread, comisión y deslizamiento) suman ${num(
        metrics.totalCosts,
      )} unidades. En real suelen ser iguales o peores.`,
    );
  }

  const tone: BacktestExplanation["tone"] =
    metrics.netProfitPct > 0 && !drawdownHigh && !sampleShort
      ? "positive"
      : metrics.netProfitPct > 0
        ? "caution"
        : "negative";

  return {
    tone,
    title:
      tone === "positive"
        ? "Resultado prometedor, pero no demostrado"
        : tone === "caution"
          ? "Hay algo, pero con sombras"
          : "El resultado no justifica confianza",
    points,
    disclaimer:
      "Un backtest mide el pasado con costes estimados. Antes de operar en real, pásalo por demo y por walk-forward.",
  };
}
