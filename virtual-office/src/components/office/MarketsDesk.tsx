import { useEffect, useMemo, useState } from "react";
import { useOfficeStore } from "@/stores/office";
import type { MarketAnalysis, MarketKind, MarketSnapshot } from "@/lib/office/types";
import {
  changeClass,
  downloadFile,
  EmptyState,
  formatCompact,
  formatPct,
  formatPrice,
  PriceChart,
  RichText,
  Spinner,
  Sparkline,
  slugify,
} from "./ui";

function analysisToMarkdown(
  snapshot: MarketSnapshot,
  analysis: MarketAnalysis,
  mode: string,
): string {
  return [
    `# ${snapshot.display} · análisis 1h`,
    "",
    `**Sesgo:** ${analysis.bias} · **Confianza:** ${analysis.confidence}/100 · **Origen:** ${mode}`,
    `**Precio:** ${formatPrice(snapshot.price)} · **Cambio 24h:** ${formatPct(snapshot.changePct)}`,
    "",
    analysis.thesis,
    "",
    "## Niveles",
    `- Entrada: ${formatPrice(analysis.levels.entry)}`,
    `- Stop: ${formatPrice(analysis.levels.stop)}`,
    `- Objetivo 1: ${formatPrice(analysis.levels.target1)}`,
    `- Objetivo 2: ${formatPrice(analysis.levels.target2)}`,
    `- R:R: ${analysis.levels.riskReward ?? "—"}`,
    "",
    "## Escenarios",
    ...analysis.scenarios.map((scenario) => `- **${scenario.name}** — ${scenario.condition} → ${scenario.target}`),
    "",
    "## Riesgos",
    ...analysis.risks.map((risk) => `- ${risk}`),
    "",
    "## Catalizadores a revisar",
    ...analysis.catalysts.map((catalyst) => `- ${catalyst}`),
    "",
    `**Invalidación:** ${analysis.invalidation}`,
    "",
    "## Checklist",
    ...analysis.checklist.map((item) => `- [ ] ${item}`),
    "",
    "> Contenido educativo. No es asesoramiento financiero.",
  ].join("\n");
}

export function MarketsDesk() {
  const markets = useOfficeStore((state) => state.markets);
  const closePanel = useOfficeStore((state) => state.closePanel);
  const setMarketTab = useOfficeStore((state) => state.setMarketTab);
  const loadMarket = useOfficeStore((state) => state.loadMarket);
  const selectAsset = useOfficeStore((state) => state.selectAsset);
  const analyzeSelected = useOfficeStore((state) => state.analyzeSelected);
  const toggleWatch = useOfficeStore((state) => state.toggleWatch);
  const setNotice = useOfficeStore((state) => state.setMarketsNotice);

  const [search, setSearch] = useState("");
  const [onlyWatch, setOnlyWatch] = useState(false);
  const [account, setAccount] = useState("10000");
  const [riskPct, setRiskPct] = useState("1");
  const [entry, setEntry] = useState("");
  const [stop, setStop] = useState("");

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadMarket();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [loadMarket]);

  const asset = markets.assets.find((candidate) => candidate.symbol === markets.selected) ?? null;

  useEffect(() => {
    setEntry("");
    setStop("");
  }, [markets.selected]);

  useEffect(() => {
    if (!markets.analysis) return;
    setEntry(markets.analysis.levels.entry !== null ? String(markets.analysis.levels.entry) : "");
    setStop(markets.analysis.levels.stop !== null ? String(markets.analysis.levels.stop) : "");
  }, [markets.analysis]);

  const assets = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return markets.assets.filter((candidate) => {
      if (onlyWatch && !markets.watchlist.includes(`${markets.market}:${candidate.symbol}`)) return false;
      if (!needle) return true;
      return `${candidate.display} ${candidate.symbol}`.toLowerCase().includes(needle);
    });
  }, [markets.assets, markets.market, markets.watchlist, onlyWatch, search]);

  const price = markets.snapshot?.price ?? asset?.price ?? null;
  const change = markets.snapshot?.changePct ?? asset?.changePct ?? 0;

  const accountValue = Number(account.replace(",", "."));
  const riskPctValue = Number(riskPct.replace(",", "."));
  const entryValue = Number(entry.replace(",", "."));
  const stopValue = Number(stop.replace(",", "."));
  const targetValue = markets.analysis?.levels.target1 ?? null;

  const riskAmount =
    Number.isFinite(accountValue) && Number.isFinite(riskPctValue) ? (accountValue * riskPctValue) / 100 : 0;
  const perUnit =
    Number.isFinite(entryValue) && Number.isFinite(stopValue) ? Math.abs(entryValue - stopValue) : 0;
  const quantity = perUnit > 0 && riskAmount > 0 ? riskAmount / perUnit : 0;
  const notional = quantity * (Number.isFinite(entryValue) ? entryValue : 0);
  const rr =
    perUnit > 0 && targetValue !== null && Number.isFinite(entryValue)
      ? Math.abs(targetValue - entryValue) / perUnit
      : null;

  const switchMarket = (market: MarketKind) => {
    setSearch("");
    setOnlyWatch(false);
    setMarketTab(market);
    void loadMarket(market);
  };

  const indicators = markets.snapshot?.indicators ?? null;

  return (
    <div
      className="oo-modal-wrap"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closePanel();
      }}
    >
      <div className="oo-modal" role="dialog" aria-modal="true" aria-label="Mesa Quant">
        <header className="oo-head">
          <span className="oo-dock__icon">📈</span>
          <div className="oo-head__title">
            <h2>Mesa Quant · Crypto & Bolsa</h2>
            <span>
              Datos públicos en vivo · indicadores 1h {markets.updatedAt ? `· ${new Date(markets.updatedAt).toLocaleTimeString("es-ES")}` : ""}
            </span>
          </div>
          <div className="oo-head__spacer" />
          <span className="oo-chip oo-mono">{markets.sources?.join(" + ") || "binance / yahoo"}</span>
          <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <div className="oo-markets">
          <aside className="oo-markets__list">
            <div className="oo-markets__tabbar">
              <div className="oo-tabs">
                <button
                  type="button"
                  className={`oo-tab ${markets.market === "crypto" ? "oo-tab--active" : ""}`}
                  onClick={() => switchMarket("crypto")}
                >
                  Crypto
                </button>
                <button
                  type="button"
                  className={`oo-tab ${markets.market === "stocks" ? "oo-tab--active" : ""}`}
                  onClick={() => switchMarket("stocks")}
                >
                  Acciones / ETF
                </button>
              </div>

              <input
                className="oo-input"
                placeholder="Buscar activo…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                style={{ padding: "7px 9px", fontSize: 12 }}
              />

              <div className="oo-row" style={{ justifyContent: "space-between" }}>
                <button
                  type="button"
                  className={`oo-filter__btn ${onlyWatch ? "oo-filter__btn--active" : ""}`}
                  onClick={() => setOnlyWatch((value) => !value)}
                >
                  ⭐ Watchlist ({markets.watchlist.filter((key) => key.startsWith(`${markets.market}:`)).length})
                </button>
                <button
                  type="button"
                  className="oo-btn oo-btn--ghost oo-btn--sm"
                  onClick={() => void loadMarket()}
                  disabled={markets.busy}
                >
                  {markets.busy ? <Spinner /> : "↻"}
                </button>
              </div>
            </div>

            <div className="oo-markets__scroll oo-scroll">
              {markets.busy && markets.assets.length === 0 ? (
                <EmptyState icon="📡" title="Cargando mercado…">
                  <Spinner />
                </EmptyState>
              ) : null}

              {!markets.busy && assets.length === 0 ? (
                <EmptyState icon="🕳️" title="Sin activos">
                  {markets.error ?? "No hay resultados para ese filtro."}
                </EmptyState>
              ) : null}

              {assets.map((candidate) => {
                const starred = markets.watchlist.includes(`${markets.market}:${candidate.symbol}`);
                return (
                  <div
                    key={candidate.symbol}
                    className={`oo-asset ${candidate.symbol === markets.selected ? "oo-asset--active" : ""}`}
                    onClick={() => selectAsset(candidate.symbol)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") selectAsset(candidate.symbol);
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="oo-asset__symbol">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleWatch(markets.market, candidate.symbol);
                          }}
                          style={{ background: "transparent", border: 0, cursor: "pointer", padding: "0 4px 0 0", color: starred ? "#fbbf24" : "#475569" }}
                          aria-label={starred ? "Quitar de watchlist" : "Añadir a watchlist"}
                          title={starred ? "Quitar de watchlist" : "Añadir a watchlist"}
                        >
                          {starred ? "★" : "☆"}
                        </button>
                        {candidate.display}
                      </div>
                      <div className={`oo-tiny ${changeClass(candidate.changePct)}`}>{formatPct(candidate.changePct)}</div>
                    </div>
                    <div className="oo-asset__price">{formatPrice(candidate.price)}</div>
                    <Sparkline values={candidate.sparkline} />
                  </div>
                );
              })}

              {markets.failures.length > 0 ? (
                <div className="oo-tiny oo-muted" style={{ padding: "8px 10px" }}>
                  Sin datos: {markets.failures.map((failure) => failure.symbol).join(", ")}
                </div>
              ) : null}
            </div>
          </aside>

          <main className="oo-markets__main oo-scroll">
            {!asset ? (
              <EmptyState icon="📊" title="Selecciona un activo">
                Elige crypto o una acción/ETF de la lista para ver precio, indicadores y el análisis del analista.
              </EmptyState>
            ) : (
              <>
                <div className="oo-row oo-row--wrap" style={{ alignItems: "flex-start", marginBottom: 14 }}>
                  <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                    <div className="oo-row" style={{ gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 22, letterSpacing: "-.02em" }}>{asset.display}</h3>
                      <span className="oo-chip oo-tiny">{markets.market === "crypto" ? "crypto" : "equity"}</span>
                      <span className="oo-chip oo-tiny">{asset.source}</span>
                    </div>
                    <div className="oo-row" style={{ gap: 10, marginTop: 7, alignItems: "baseline" }}>
                      <span className="oo-price">{formatPrice(price)}</span>
                      <span className={changeClass(change)} style={{ fontSize: 14, fontWeight: 600 }}>
                        {formatPct(change)} <span className="oo-tiny oo-muted">24h</span>
                      </span>
                    </div>
                  </div>

                  <div className="oo-row" style={{ gap: 7 }}>
                    <button
                      type="button"
                      className="oo-btn oo-btn--ghost oo-btn--sm"
                      onClick={() => toggleWatch(markets.market, asset.symbol)}
                    >
                      {markets.watchlist.includes(`${markets.market}:${asset.symbol}`) ? "⭐ En watchlist" : "☆ Watchlist"}
                    </button>
                    <button
                      type="button"
                      className="oo-btn oo-btn--primary"
                      onClick={() => void analyzeSelected()}
                      disabled={markets.analysisBusy}
                    >
                      {markets.analysisBusy ? <Spinner /> : "Analizar con Quant"}
                    </button>
                  </div>
                </div>

                <div className="oo-statgrid" style={{ marginBottom: 14 }}>
                  <Stat label="Máx. 24h" value={formatPrice(markets.snapshot?.high ?? asset.high)} />
                  <Stat label="Mín. 24h" value={formatPrice(markets.snapshot?.low ?? asset.low)} />
                  <Stat label="Volumen 24h" value={formatCompact(markets.snapshot?.volume ?? asset.volume)} />
                  <Stat label="Actualizado" value={new Date(asset.updatedAt).toLocaleTimeString("es-ES")} />
                </div>

                <div className="oo-chart" style={{ marginBottom: 14 }}>
                  {markets.snapshot ? (
                    <PriceChart
                      candles={markets.snapshot.candles}
                      support={indicators?.support}
                      resistance={indicators?.resistance}
                      height={200}
                    />
                  ) : (
                    <Sparkline
                      values={asset.sparkline}
                      width={640}
                      height={160}
                      className="oo-spark-full"
                    />
                  )}
                  <div className="oo-row" style={{ justifyContent: "space-between", marginTop: 6 }}>
                    <span className="oo-tiny oo-muted">
                      {markets.snapshot ? `${markets.snapshot.period.bars} velas · ${markets.snapshot.period.interval}` : "sparkline 48h"}
                    </span>
                    {markets.snapshot ? (
                      <span className="oo-tiny oo-muted">
                        Rango periodo {formatPrice(markets.snapshot.period.low)} – {formatPrice(markets.snapshot.period.high)}
                      </span>
                    ) : null}
                  </div>
                </div>

                {markets.error ? <div className="oo-error" style={{ marginBottom: 12 }}>{markets.error}</div> : null}
                {markets.analysisError ? <div className="oo-error" style={{ marginBottom: 12 }}>{markets.analysisError}</div> : null}
                {markets.notice ? (
                  <div className="oo-warn" style={{ marginBottom: 12 }}>
                    <span>ℹ️</span>
                    <span style={{ flex: 1 }}>{markets.notice}</span>
                    <button
                      type="button"
                      onClick={() => setNotice(null)}
                      style={{ background: "transparent", border: 0, color: "inherit", cursor: "pointer" }}
                      aria-label="Cerrar aviso"
                    >
                      ✕
                    </button>
                  </div>
                ) : null}

                {indicators ? (
                  <section style={{ marginBottom: 16 }}>
                    <div className="oo-section__head">
                      <h3>Indicadores (1h)</h3>
                      <span className="oo-chip oo-tiny">{indicators.trendLabel}</span>
                      <span className="oo-line" />
                    </div>
                    <div className="oo-statgrid">
                      <Stat label="RSI 14" value={indicators.rsi14 === null ? "—" : indicators.rsi14.toFixed(1)} tone={indicators.rsi14 !== null && indicators.rsi14 > 70 ? "down" : indicators.rsi14 !== null && indicators.rsi14 < 30 ? "up" : undefined} />
                      <Stat label="SMA 20" value={formatPrice(indicators.sma20)} />
                      <Stat label="SMA 50" value={formatPrice(indicators.sma50)} />
                      <Stat label="MACD hist" value={indicators.macd ? indicators.macd.hist.toFixed(3) : "—"} tone={indicators.macd && indicators.macd.hist > 0 ? "up" : "down"} />
                      <Stat label="ATR %" value={indicators.atrPct === null ? "—" : `${indicators.atrPct.toFixed(2)}%`} />
                      <Stat label="Volatilidad 24h" value={`${indicators.volatilityPct.toFixed(1)}%`} />
                      <Stat label="Soporte" value={formatPrice(indicators.support)} />
                      <Stat label="Resistencia" value={formatPrice(indicators.resistance)} />
                      <Stat label="Bollinger" value={indicators.bb ? `${indicators.bb.widthPct.toFixed(1)}%` : "—"} />
                      <Stat label="Tendencia" value={`${indicators.trendScore > 0 ? "+" : ""}${indicators.trendScore}/3`} />
                    </div>
                  </section>
                ) : null}

                {markets.analysis ? (
                  <section style={{ marginBottom: 16 }}>
                    <div className="oo-section__head">
                      <h3>Análisis del analista</h3>
                      <span className={`oo-bias oo-bias--${markets.analysis.bias}`}>{markets.analysis.bias}</span>
                      <span className="oo-chip oo-tiny">{markets.analysisMode === "ai" ? "IA" : "reglas"}</span>
                      <span className="oo-line" />
                      <button
                        type="button"
                        className="oo-btn oo-btn--ghost oo-btn--sm"
                        onClick={() => {
                          if (!markets.snapshot || !markets.analysis) return;
                          downloadFile(
                            `${slugify(markets.snapshot.display)}-analisis.md`,
                            analysisToMarkdown(markets.snapshot, markets.analysis, markets.analysisMode ?? "reglas"),
                          );
                        }}
                      >
                        .md
                      </button>
                    </div>

                    <div className="oo-row" style={{ gap: 8, marginBottom: 10 }}>
                      <span className="oo-tiny oo-muted">Confianza</span>
                      <div className="oo-progress" style={{ flex: 1 }}>
                        <div className="oo-progress__bar" style={{ width: `${markets.analysis.confidence}%` }} />
                      </div>
                      <span className="oo-tiny oo-mono">{markets.analysis.confidence}/100</span>
                    </div>

                    <div className="oo-card" style={{ marginBottom: 10 }}>
                      <RichText text={markets.analysis.thesis} />
                    </div>

                    <div className="oo-levels" style={{ marginBottom: 10 }}>
                      <Level label="Entrada" value={markets.analysis.levels.entry} />
                      <Level label="Stop" value={markets.analysis.levels.stop} tone="down" />
                      <Level label="Objetivo 1" value={markets.analysis.levels.target1} tone="up" />
                      <Level label="Objetivo 2" value={markets.analysis.levels.target2} tone="up" />
                      <div className="oo-level">
                        <div className="oo-level__k">R:R</div>
                        <div className="oo-level__v">{markets.analysis.levels.riskReward ?? "—"}</div>
                      </div>
                    </div>

                    <div className="oo-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", marginBottom: 10 }}>
                      <div className="oo-card">
                        <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
                          Escenarios
                        </div>
                        {markets.analysis.scenarios.map((scenario) => (
                          <div key={scenario.name} style={{ marginBottom: 8 }}>
                            <strong style={{ fontSize: 12 }}>{scenario.name}</strong>
                            <div className="oo-small oo-muted" style={{ lineHeight: 1.5 }}>
                              {scenario.condition} → {scenario.target}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="oo-card">
                        <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
                          Riesgos
                        </div>
                        <ul className="oo-small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, color: "#fca5a5" }}>
                          {markets.analysis.risks.map((risk) => (
                            <li key={risk}>{risk}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="oo-card">
                        <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
                          Revisar antes de operar
                        </div>
                        <ul className="oo-small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, color: "#cbd5e1" }}>
                          {markets.analysis.catalysts.map((catalyst) => (
                            <li key={catalyst}>{catalyst}</li>
                          ))}
                          <li>{markets.analysis.invalidation}</li>
                        </ul>
                      </div>
                    </div>

                    <div className="oo-card">
                      <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
                        Checklist
                      </div>
                      <ul className="oo-small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, color: "#cbd5e1" }}>
                        {markets.analysis.checklist.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </section>
                ) : null}

                <section style={{ marginBottom: 8 }}>
                  <div className="oo-section__head">
                    <h3>Calculadora de posición</h3>
                    <span className="oo-chip oo-tiny">riesgo primero</span>
                    <span className="oo-line" />
                  </div>
                  <div className="oo-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", marginBottom: 10 }}>
                    <label className="oo-col" style={{ gap: 4 }}>
                      <span className="oo-tiny oo-muted">Capital</span>
                      <input className="oo-input" value={account} onChange={(event) => setAccount(event.target.value)} inputMode="decimal" />
                    </label>
                    <label className="oo-col" style={{ gap: 4 }}>
                      <span className="oo-tiny oo-muted">Riesgo (%)</span>
                      <input className="oo-input" value={riskPct} onChange={(event) => setRiskPct(event.target.value)} inputMode="decimal" />
                    </label>
                    <label className="oo-col" style={{ gap: 4 }}>
                      <span className="oo-tiny oo-muted">Entrada</span>
                      <input className="oo-input" value={entry} onChange={(event) => setEntry(event.target.value)} placeholder="precio" inputMode="decimal" />
                    </label>
                    <label className="oo-col" style={{ gap: 4 }}>
                      <span className="oo-tiny oo-muted">Stop</span>
                      <input className="oo-input" value={stop} onChange={(event) => setStop(event.target.value)} placeholder="precio" inputMode="decimal" />
                    </label>
                  </div>

                  <div className="oo-statgrid">
                    <Stat label="Riesgo máximo" value={`$${formatPrice(riskAmount)}`} />
                    <Stat label="Distancia al stop" value={perUnit > 0 ? formatPrice(perUnit) : "—"} />
                    <Stat label="Tamaño" value={quantity > 0 ? `${quantity.toFixed(quantity < 1 ? 4 : 2)} u.` : "—"} />
                    <Stat label="Nocional" value={notional > 0 ? `$${formatCompact(notional)}` : "—"} />
                    <Stat label="R:R con T1" value={rr ? rr.toFixed(2) : "—"} tone={rr && rr >= 2 ? "up" : undefined} />
                  </div>

                  {perUnit > 0 && stopValue > entryValue && markets.analysis?.bias === "alcista" ? (
                    <div className="oo-warn" style={{ marginTop: 10 }}>
                      <span>⚠️</span>
                      <span>El stop está por encima de la entrada en un sesgo alcista. Revisa las órdenes.</span>
                    </div>
                  ) : null}
                </section>

                <p className="oo-disclaimer">
                  Contenido educativo y de investigación. No es asesoramiento financiero ni una recomendación de
                  inversión. Los precios pueden retrasarse o contener errores; verifica siempre en tu broker o
                  exchange. El trading con apalancamiento puede perder más de lo invertido.
                </p>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="oo-stat">
      <div className="oo-stat__label">{label}</div>
      <div className={`oo-stat__value ${tone === "up" ? "oo-up" : tone === "down" ? "oo-down" : ""}`}>{value}</div>
    </div>
  );
}

function Level({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | null;
  tone?: "up" | "down";
}) {
  return (
    <div className="oo-level">
      <div className="oo-level__k">{label}</div>
      <div className={`oo-level__v ${tone === "up" ? "oo-up" : tone === "down" ? "oo-down" : ""}`}>
        {formatPrice(value)}
      </div>
    </div>
  );
}
