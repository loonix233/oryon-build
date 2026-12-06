"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18nProvider";
import {
  MARKET_GROUPS,
  instrumentsFor,
  marketGroupFor,
} from "@/lib/live/instruments";
import { normalizeSymbol, symbolMatchesStrategy } from "@/lib/live/symbols";
import type { DeploymentSizingMode } from "@/lib/live/sizing";
import type { Strategy } from "@/lib/strategy/schema";

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
const DAY_KEYS = [
  ["Lunes", 1],
  ["Martes", 2],
  ["Miércoles", 3],
  ["Jueves", 4],
  ["Viernes", 5],
  ["Sábado", 6],
  ["Domingo", 7],
] as const;
const SESSION_KEYS = [
  ["asia", "Asia"],
  ["london", "Londres"],
  ["overlap", "Solapamiento"],
  ["newYork", "Nueva York"],
  ["offHours", "Fuera de sesión"],
] as const;

export interface DeploymentSettingsInitial {
  id: string;
  symbol: string;
  timeframe: string;
  status: string;
  strategySymbol: string;
  description: string;
  direction: "auto" | "long" | "short";
  entryMode: "signal" | "everyCandle";
  lossTimeStopBars: number;
  definition?: Strategy;
  timeFilter: Strategy["timeFilter"] | null;
  maxOpenPositions: number;
  closeAtR: number;
  stopLossX: number;
  riskPct: number;
  sizingMode: DeploymentSizingMode;
  fixedAmount: number;
  fixedLots: number;
  maxDailyLossPct: number;
}

/**
 * Edita el activo, la temporalidad y el filtro horario de un despliegue.
 *
 * Solo se abre con el despliegue detenido: cambiar el símbolo o la vela con
 * una posición abierta dejaría el stop/objetivo calculados sobre otro activo.
 */
export function DeploymentSettingsDialog({
  initial,
  onClose,
  onSaved,
}: {
  initial: DeploymentSettingsInitial;
  onClose: () => void;
  onSaved: (deployment: unknown) => void;
}) {
  const t = useT();
  const [symbol, setSymbol] = useState(initial.symbol);
  const [description, setDescription] = useState(initial.description ?? "");
  const [query, setQuery] = useState(initial.symbol);
  const [timeframe, setTimeframe] = useState(initial.timeframe);
  const [direction, setDirection] = useState<"auto" | "long" | "short">(
    initial.direction ?? "auto",
  );
  const [entryMode, setEntryMode] = useState<"signal" | "everyCandle">(
    initial.entryMode ?? "signal",
  );
  const [lossTimeStopBars, setLossTimeStopBars] = useState(
    String(initial.lossTimeStopBars ?? 0),
  );
  const [maxOpenPositions, setMaxOpenPositions] = useState(
    String(initial.maxOpenPositions ?? 1),
  );
  const [closeAtR, setCloseAtR] = useState(String(initial.closeAtR ?? 0));
  const [stopLossX, setStopLossX] = useState(String(initial.stopLossX ?? 0));
  const [riskPct, setRiskPct] = useState(String(initial.riskPct ?? 1));
  const [sizingMode, setSizingMode] = useState<DeploymentSizingMode>(
    initial.sizingMode ?? "equityPct",
  );
  const [fixedAmount, setFixedAmount] = useState(
    String(initial.fixedAmount ?? 100),
  );
  const [fixedLots, setFixedLots] = useState(String(initial.fixedLots ?? 0.01));
  const [maxDailyLossPct, setMaxDailyLossPct] = useState(
    String(initial.maxDailyLossPct ?? 3),
  );
  const [marketGroup, setMarketGroup] = useState(() =>
    marketGroupFor(initial.symbol),
  );
  const [filterEnabled, setFilterEnabled] = useState(
    initial.timeFilter?.enabled === true,
  );
  const [days, setDays] = useState<number[]>(
    initial.timeFilter?.days ?? [1, 2, 3, 4, 5],
  );
  const [startHour, setStartHour] = useState(
    initial.timeFilter?.startHourUtc ?? 0,
  );
  const [endHour, setEndHour] = useState(initial.timeFilter?.endHourUtc ?? 23);
  const [sessions, setSessions] = useState<string[]>(
    initial.timeFilter?.sessions ?? [],
  );
  const [results, setResults] = useState<
    Array<{ name: string; description: string }>
  >([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    winRatePct: number;
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    profitFactor: number | null;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const definitionKey = initial.definition
    ? JSON.stringify(initial.definition)
    : "";

  const instruments = useMemo(
    () => instrumentsFor(marketGroup),
    [marketGroup],
  );
  const mismatch =
    symbol.trim().length > 0 &&
    !symbolMatchesStrategy(initial.strategySymbol, symbol);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `/api/live/symbols?q=${encodeURIComponent(query)}`,
          { cache: "no-store" },
        );
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          symbols?: Array<{ name: string; description: string }>;
        } | null;
        setResults(
          response.ok && payload?.ok ? (payload.symbols ?? []).slice(0, 20) : [],
        );
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setPreviewLoading(true);
      setPreviewError("");
      try {
        const response = await fetch(
          `/api/live/deployments/${initial.id}/preview`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              symbol: symbol.trim().toUpperCase(),
              timeframe,
              direction,
              closeAtR: Number(closeAtR.replace(",", ".")),
            }),
          },
        );
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          metrics?: {
            winRatePct: number;
            netProfitPct: number;
            maxDrawdownPct: number;
            totalTrades: number;
            profitFactor: number | null;
          };
          error?: string;
        } | null;
        if (!response.ok || !payload?.ok || !payload.metrics) {
          setPreview(null);
          setPreviewError(
            payload?.error ?? t("No se pudo calcular la rentabilidad."),
          );
          return;
        }
        setPreview(payload.metrics);
      } catch {
        if (!controller.signal.aborted) {
          setPreview(null);
          setPreviewError(t("No se pudo calcular la rentabilidad."));
        }
      } finally {
        if (!controller.signal.aborted) setPreviewLoading(false);
      }
    }, 700);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [initial.id, definitionKey, symbol, timeframe, direction, closeAtR, t]);

  const toggleDay = (day: number) => {
    setDays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  };

  const toggleSession = (session: string) => {
    setSessions((current) =>
      current.includes(session)
        ? current.filter((item) => item !== session)
        : [...current, session],
    );
  };

  const resetStats = async () => {
    if (
      !window.confirm(
        t(
          "¿Reiniciar el historial de este despliegue? Se borrarán las operaciones cerradas, la curva de equity y los avisos. No se tocan la configuración ni las posiciones abiertas.",
        ),
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/live/deployments/${encodeURIComponent(initial.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset-stats" }),
        },
      );
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        deployment?: unknown;
      } | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo reiniciar el historial."));
        return;
      }
      onSaved(payload.deployment);
    } catch {
      setError(t("No se pudo reiniciar el historial."));
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!symbol.trim()) {
      setError(t("Elige un símbolo del bróker."));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/live/deployments/${encodeURIComponent(initial.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            symbol: symbol.trim().toUpperCase(),
            description,
            timeframe,
            direction,
            entryMode,
            lossTimeStopBars: Number(lossTimeStopBars.replace(",", ".")),
            maxOpenPositions: Number(maxOpenPositions.replace(",", ".")),
            closeAtR: Number(closeAtR.replace(",", ".")),
            stopLossX: Number(stopLossX.replace(",", ".")),
            riskPct: Number(riskPct.replace(",", ".")),
            sizingMode,
            fixedAmount: Number(fixedAmount.replace(",", ".")),
            fixedLots: Number(fixedLots.replace(",", ".")),
            maxDailyLossPct: Number(maxDailyLossPct.replace(",", ".")),
            timeFilter: {
              enabled: filterEnabled,
              days,
              startHourUtc: startHour,
              endHourUtc: endHour,
              sessions,
            },
          }),
        },
      );
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        deployment?: unknown;
      } | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo guardar la configuración."));
        return;
      }
      onSaved(payload.deployment);
      onClose();
    } catch {
      setError(t("No se pudo guardar la configuración."));
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto bg-ink/35 p-4 pt-[5vh] backdrop-blur-sm sm:p-6 sm:pt-[7vh]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Configurar despliegue")}
        className="w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-6 py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
              {t("Despliegue")}
            </p>
            <h2 className="mt-1.5 font-display text-[26px] leading-none text-ink">
              {t("Configurar despliegue")}
            </h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-muted">
              {t(
                "Elige el activo, cada cuánto evalúa y en qué días, horas o sesiones puede abrir.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Cerrar")}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            ×
          </button>
        </header>

        <div className="flex flex-col gap-5 px-6 py-5">
          <section>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Activo")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MARKET_GROUPS.map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => setMarketGroup(group)}
                  className={`rounded-full border px-3 py-1 text-[11px] transition ${
                    marketGroup === group
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {t(group)}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {instruments.map((item) => {
                const active =
                  normalizeSymbol(symbol) === normalizeSymbol(item.broker) ||
                  normalizeSymbol(symbol).startsWith(
                    normalizeSymbol(item.broker),
                  );
                return (
                  <button
                    key={item.data}
                    type="button"
                    title={item.label}
                    onClick={() => {
                      setSymbol(item.broker);
                      setQuery(item.broker);
                    }}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                      active
                        ? "border-accent/50 bg-accent/10 text-accent"
                        : "border-line/70 bg-paper text-ink/80 hover:border-accent/40 hover:text-accent"
                    }`}
                  >
                    {item.broker}
                  </button>
                );
              })}
            </div>

            <input
              className="mt-3 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] uppercase text-ink outline-none focus:border-accent/60"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value.toUpperCase());
                setSymbol(event.target.value.toUpperCase());
              }}
              placeholder={t("Símbolo exacto del bróker")}
            />
            {searching ? (
              <p className="mt-1 text-[10px] text-muted/70">
                {t("Buscando…")}
              </p>
            ) : results.length > 0 ? (
              <div className="mt-1 flex max-h-32 flex-col overflow-y-auto rounded-lg border border-line">
                {results.map((row) => (
                  <button
                    key={row.name}
                    type="button"
                    onClick={() => {
                      setSymbol(row.name);
                      setQuery(row.name);
                    }}
                    className="flex items-center justify-between gap-3 border-b border-line/60 px-3 py-1.5 text-left last:border-b-0 hover:bg-surface-2/60"
                  >
                    <span className="font-mono text-[11px] text-ink">
                      {row.name}
                    </span>
                    <span className="truncate text-[10px] text-muted">
                      {row.description}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {mismatch ? (
              <p className="mt-2 rounded-lg border border-accent-2/30 bg-accent-2/5 px-3 py-2 text-[10.5px] leading-relaxed text-accent-2">
                {t(
                  "La estrategia se aplicará a este activo; las señales pueden no ser las mismas que en el símbolo original.",
                )}
              </p>
            ) : null}
          </section>

          <section>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Evaluación")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TIMEFRAMES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTimeframe(item)}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                    timeframe === item
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {item.toUpperCase()}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Tamaño y riesgo")}
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Tamaño por operación")}
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ["equityPct", "% equity"],
                      ["fixedAmount", t("Importe")],
                      ["fixedLots", t("Lotes")],
                    ] as Array<[DeploymentSizingMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSizingMode(mode)}
                      className={`rounded-lg border px-2 py-1.5 text-[10px] transition ${
                        sizingMode === mode
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {sizingMode === "equityPct" ? (
                  <input
                    value={riskPct}
                    onChange={(event) => setRiskPct(event.target.value)}
                    inputMode="decimal"
                    className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                  />
                ) : sizingMode === "fixedAmount" ? (
                  <input
                    value={fixedAmount}
                    onChange={(event) => setFixedAmount(event.target.value)}
                    inputMode="decimal"
                    className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                  />
                ) : (
                  <input
                    value={fixedLots}
                    onChange={(event) => setFixedLots(event.target.value)}
                    inputMode="decimal"
                    className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                  />
                )}
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("límite de pérdida diaria (%)")}
                </span>
                <input
                  value={maxDailyLossPct}
                  onChange={(event) => setMaxDailyLossPct(event.target.value)}
                  inputMode="decimal"
                  className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
              </label>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
              {t("El lote se ajusta al mínimo y al paso del bróker.")}
            </p>
          </section>

          <section>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Operativa")}
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Operaciones por señal")}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <input
                    value={maxOpenPositions}
                    onChange={(event) => setMaxOpenPositions(event.target.value)}
                    inputMode="numeric"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                  />
                  {["1", "3", "5", "10", "20", "50"].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMaxOpenPositions(value)}
                      className={`rounded-full border px-2 py-1 font-mono text-[9px] transition ${
                        maxOpenPositions === value
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Operar en")}
                </span>
                <select
                  value={direction}
                  onChange={(event) =>
                    setDirection(
                      event.target.value as "auto" | "long" | "short",
                    )
                  }
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/60"
                >
                  <option value="auto">{t("Automático")}</option>
                  <option value="long">{t("Compra")}</option>
                  <option value="short">{t("Venta")}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Entrada")}
                </span>
                <select
                  value={entryMode}
                  onChange={(event) =>
                    setEntryMode(
                      event.target.value as "signal" | "everyCandle",
                    )
                  }
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/60"
                >
                  <option value="signal">
                    {t("Señal de la estrategia")}
                  </option>
                  <option value="everyCandle">
                    {t("Cada vela (máximo)")}
                  </option>
                </select>
                <span className="text-[9.5px] leading-relaxed text-muted/70">
                  {entryMode === "everyCandle"
                    ? t(
                        "En cada vela cerrada abre hasta el máximo de operaciones, sin esperar señal.",
                      )
                    : t("Espera la señal de la estrategia.")}
                </span>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Cerrar al alcanzar")} (x)</span>
                <input
                  value={closeAtR}
                  onChange={(event) => setCloseAtR(event.target.value)}
                  inputMode="decimal"
                  className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-muted">
                  {t("Stop al alcanzar")} (x)</span>
                <input
                  value={stopLossX}
                  onChange={(event) => setStopLossX(event.target.value)}
                  inputMode="decimal"
                  className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
                <span className="text-[9.5px] leading-relaxed text-muted/70">
                  {t(
                    "0 = stop de la estrategia. Con importe 100 y x0,5 pierde 50 € por operación; x1 pierde 100 €.",
                  )}
                </span>
              </label>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
              {t(
                "Cada señal abrirá hasta ese número de operaciones. El tamaño se reparte entre ellas; con lotes fijos se usa ese lote en cada una.",
              )}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
              {t(
                "Con importe 100 y x1,2 cierra al ganar 20 € (100 → 120). Con x1,5 al ganar 50 € (100 → 150). Se aplica a cada operación por separado.",
              )}
            </p>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-muted">
                {t("Cerrar en pérdida tras (velas)")}
              </span>
              <input
                value={lossTimeStopBars}
                onChange={(event) => setLossTimeStopBars(event.target.value)}
                inputMode="numeric"
                className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
              />
              <span className="text-[9.5px] leading-relaxed text-muted/70">
                {t(
                  "Si tras N velas la posición sigue en pérdidas, se cierra. 0 = desactivado.",
                )}
              </span>
            </label>
          </section>

          <section className="rounded-xl border border-line bg-surface-2/30 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Descripción del despliegue")}
            </p>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t("Explica en una frase qué hace este bot.")}
              className="mt-2 w-full resize-y rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/60"
            />
          </section>

          <section className="rounded-xl border border-line bg-surface-2/30 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Rentabilidad histórica")}
            </p>
            {previewLoading ? (
              <p className="mt-2 text-[11px] text-muted">{t("Calculando.")}</p>
            ) : preview ? (
              <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <div className="rounded-lg border border-line/60 bg-paper px-2 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                    {t("Acierto")}
                  </p>
                  <p className="mt-0.5 font-display text-[16px] text-ink">
                    {preview.winRatePct.toFixed(1)} %
                  </p>
                </div>
                <div className="rounded-lg border border-line/60 bg-paper px-2 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                    {t("Beneficio")}
                  </p>
                  <p
                    className={`mt-0.5 font-display text-[16px] ${
                      preview.netProfitPct >= 0 ? "text-up" : "text-down"
                    }`}
                  >
                    {preview.netProfitPct.toFixed(2)} %
                  </p>
                </div>
                <div className="rounded-lg border border-line/60 bg-paper px-2 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                    {t("Drawdown")}
                  </p>
                  <p className="mt-0.5 font-display text-[16px] text-ink">
                    {preview.maxDrawdownPct.toFixed(2)} %
                  </p>
                </div>
                <div className="rounded-lg border border-line/60 bg-paper px-2 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                    {t("Operaciones")}
                  </p>
                  <p className="mt-0.5 font-display text-[16px] text-ink">
                    {preview.totalTrades}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-muted">
                {previewError || t("Sin datos.")}
              </p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
              {t(
                "Histórico sobre los últimos datos disponibles; no garantiza resultados futuros.",
              )}
            </p>
          </section>

          <section className="rounded-xl border border-line bg-surface-2/30 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Estadísticas del despliegue")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {t(
                "Borra el historial de operaciones cerradas, la curva de equity y los avisos. No cambia la configuración ni las posiciones abiertas.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void resetStats()}
              disabled={saving}
              className="mt-3 rounded-full border border-down/40 bg-down/5 px-4 py-2 text-[11px] text-down transition hover:bg-down/10 disabled:opacity-40"
            >
              {t("Reiniciar historial")}
            </button>
          </section>

          <section className="rounded-xl border border-line bg-surface-2/30 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                  {t("Filtro horario")}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {t("Solo abre dentro de estos días, horas y sesiones.")}
                </p>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-ink">
                <input
                  type="checkbox"
                  checked={filterEnabled}
                  onChange={(event) => setFilterEnabled(event.target.checked)}
                />
                {t("Activar")}
              </label>
            </div>

            {filterEnabled ? (
              <div className="mt-3 flex flex-col gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                    {t("Días")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {DAY_KEYS.map(([label, day]) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-full border px-2.5 py-1 text-[10.5px] transition ${
                          days.includes(day)
                            ? "border-accent/50 bg-accent/10 text-accent"
                            : "border-line bg-paper text-muted hover:text-ink"
                        }`}
                      >
                        {t(label)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("Desde (UTC)")}
                    </span>
                    <select
                      className="field"
                      value={startHour}
                      onChange={(event) => setStartHour(Number(event.target.value))}
                    >
                      {Array.from({ length: 24 }, (_, hour) => (
                        <option key={hour} value={hour}>
                          {String(hour).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("Hasta (UTC)")}
                    </span>
                    <select
                      className="field"
                      value={endHour}
                      onChange={(event) => setEndHour(Number(event.target.value))}
                    >
                      {Array.from({ length: 24 }, (_, hour) => (
                        <option key={hour} value={hour}>
                          {String(hour).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                    {t("Sesiones (vacío = todas)")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SESSION_KEYS.map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleSession(id)}
                        className={`rounded-full border px-2.5 py-1 text-[10.5px] transition ${
                          sessions.includes(id)
                            ? "border-accent/50 bg-accent/10 text-accent"
                            : "border-line bg-paper text-muted hover:text-ink"
                        }`}
                      >
                        {t(label)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {error ? (
            <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-line/70 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:text-ink disabled:opacity-50"
            >
              {t("Cancelar")}
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {saving ? t("Guardando…") : t("Guardar cambios")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
