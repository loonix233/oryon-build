"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { symbolMatchesStrategy, normalizeSymbol } from "@/lib/live/symbols";
import { displaySymbol } from "@/lib/market/symbols";
import type { DeploymentSizingMode } from "@/lib/live/sizing";
import {
  MARKET_GROUPS,
  instrumentsFor,
  marketGroupFor,
} from "@/lib/live/instruments";
import { useRouter } from "next/navigation";
import { formatNumber } from "@/lib/format";
import { FieldHelp } from "@/components/FieldHelp";
import { Mt5HelpDialog } from "@/components/Mt5HelpDialog";
import { Mt5AccountButton } from "@/components/Mt5AccountButton";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

interface SymbolRow {
  name: string;
  description: string;
  path: string;
  trade_mode: number;
  volume_min: number;
  volume_step: number;
  volume_max: number;
  contract_size: number;
  digits: number;
  spread: number;
}

interface AccountInfo {
  login: number;
  server: string;
  currency: string;
  balance: number;
  equity: number;
  trade_mode: number;
  leverage?: number;
}

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;

interface DeployDialogProps {
  versions: Array<{ id: string; version: number }>;
  defaultVersionId: string;
  defaultSymbol: string;
  defaultTimeframe: string;
  defaultRiskPct: number;
  strategyName: string;
  /** Abre el diálogo nada más montarlo (flujo del modo Fácil). */
  defaultOpen?: boolean;
  /** Operaciones simultáneas sugeridas (scalping usa varias). */
  defaultMaxOpenPositions?: number;
  /** Cierre sugerido en R (0 = usar el objetivo de la estrategia). */
  defaultCloseAtR?: number;
  /** Se llama al cerrar; el padre puede desmontar el diálogo. */
  onClose?: () => void;
}

type Mode = "dry" | "live";
type Destination = "dry" | "demo" | "real";

export function DeployDialog({
  versions,
  defaultVersionId,
  defaultSymbol,
  defaultTimeframe,
  defaultRiskPct,
  strategyName,
  defaultOpen = false,
  defaultMaxOpenPositions = 1,
  defaultCloseAtR = 0,
  onClose,
}: DeployDialogProps) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [versionId, setVersionId] = useState(defaultVersionId);
  const [timeframe, setTimeframe] = useState(defaultTimeframe);
  const [destination, setDestination] = useState<Destination>("dry");
  const [marketGroup, setMarketGroup] = useState(() =>
    marketGroupFor(defaultSymbol),
  );
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [query, setQuery] = useState(defaultSymbol);
  const [riskPct, setRiskPct] = useState(
    String(Math.max(0.01, Math.min(100, defaultRiskPct || 1))),
  );
  const [sizingMode, setSizingMode] =
    useState<DeploymentSizingMode>("equityPct");
  const [fixedAmount, setFixedAmount] = useState("100");
  const [fixedLots, setFixedLots] = useState("0.01");
  const [maxOpenPositions, setMaxOpenPositions] = useState(
    String(Math.max(1, Math.min(50, defaultMaxOpenPositions))),
  );
  const [closeAtR, setCloseAtR] = useState(
    String(Math.max(0, Math.min(10, defaultCloseAtR))),
  );
  const [entryMode, setEntryMode] = useState<"signal" | "everyCandle">(
    "signal",
  );
  const [lossTimeStopBars, setLossTimeStopBars] = useState("0");
  const [maxDailyLossPct, setMaxDailyLossPct] = useState("3");
  const [allowReal, setAllowReal] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [symbols, setSymbols] = useState<SymbolRow[]>([]);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [bridgeError, setBridgeError] = useState("");
  const [error, setError] = useState("");
  const [mt5Help, setMt5Help] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setAccount(null);
        setBridgeError(t("MetaTrader 5 no está conectado"));
        return;
      }
      setAccount(payload.health.account as AccountInfo);
      setBridgeError("");
    } catch {
      setAccount(null);
      setBridgeError(t("MetaTrader 5 no está conectado"));
    }
  }, [t]);

  const searchSymbols = useCallback(async (value: string) => {
    try {
      const response = await fetch(
        `/api/live/symbols?q=${encodeURIComponent(value)}`,
        { cache: "no-store" },
      );
      const payload = await response.json();
      setSymbols(response.ok && payload.ok ? (payload.symbols as SymbolRow[]) : []);
      if (!response.ok) {
        setBridgeError(t("MetaTrader 5 no está conectado"));
      }
    } catch {
      setSymbols([]);
    }
  }, [t]);

  useEffect(() => {
    if (!open) return;
    // En segundo plano para no encadenar setState dentro del efecto.
    const timer = setTimeout(() => {
      void loadStatus();
    }, 0);
    return () => clearTimeout(timer);
  }, [open, loadStatus]);

  useEffect(() => {
    if (!open) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      void searchSymbols(query);
    }, 280);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [query, open, searchSymbols]);

  const selected = useMemo(
    () => symbols.find((row) => row.name === symbol) ?? null,
    [symbols, symbol],
  );

  const instruments = useMemo(
    () => instrumentsFor(marketGroup),
    [marketGroup],
  );

  const isRealAccount = account !== null && account.trade_mode !== 0;
  const destinationAllowed =
    destination === "dry" ||
    (destination === "demo" && account !== null && account.trade_mode === 0) ||
    (destination === "real" && account !== null && account.trade_mode !== 0);
  const effectiveDestination: Destination = destinationAllowed ? destination : "dry";
  const mode: Mode = effectiveDestination === "dry" ? "dry" : "live";
  const symbolMismatch =
    symbol.trim().length > 0 && !symbolMatchesStrategy(defaultSymbol, symbol);
  const sizingValue =
    sizingMode === "equityPct"
      ? Number(riskPct.replace(",", "."))
      : sizingMode === "fixedAmount"
        ? Number(fixedAmount.replace(",", "."))
        : Number(fixedLots.replace(",", "."));
  const validSizing = Number.isFinite(sizingValue) && sizingValue > 0;
  const canSubmit =
    !submitting &&
    validSizing &&
    !symbolMismatch &&
    symbol.trim().length > 0 &&
    (effectiveDestination === "dry" ||
      (!bridgeError &&
        accepted &&
        (effectiveDestination !== "real" || allowReal)));

  const close = () => {
    setOpen(false);
    onClose?.();
  };


  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        data-testid="deploy-open"
        className="rounded-full border border-accent/40 bg-accent/5 px-5 py-2 text-[12px] font-medium text-accent transition hover:bg-accent/10"
      >
        {t("Operar en MT5")}
      </button>
    );
  }

  const submit = async () => {
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/live/deployments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          mode,
          symbol: symbol.trim(),
          timeframe,
          riskPct: Number(riskPct.replace(",", ".")),
          sizingMode,
          fixedAmount: Number(fixedAmount.replace(",", ".")),
          fixedLots: Number(fixedLots.replace(",", ".")),
          maxOpenPositions: Number(maxOpenPositions.replace(",", ".")),
          closeAtR: Number(closeAtR.replace(",", ".")),
          entryMode,
          lossTimeStopBars: Number(lossTimeStopBars.replace(",", ".")),
          maxDailyLossPct: Number(maxDailyLossPct.replace(",", ".")),
          allowReal: effectiveDestination === "real" && allowReal,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        const message = String(payload.error ?? "");
        if (
          /puente|bridge|MT5|MetaTrader|ECONNREFUSED|no está escuchando/i.test(
            message,
          )
        ) {
          setBridgeError(t("MetaTrader 5 no está conectado"));
          setMt5Help(true);
          return;
        }
        setError(message || t("No se pudo crear el despliegue."));
        return;
      }
      close();
      router.push(`/operar/${payload.id}`);
    } catch {
      setError(t("No se pudo crear el despliegue."));
    } finally {
      setSubmitting(false);
    }
  };

  // El diálogo se monta en <body>: las tarjetas de estrategia usan transform y
  // overflow-hidden al pasar el ratón, y eso rompería el `position: fixed`
  // (el modal quedaba recortado dentro de la tarjeta).
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      onClick={() => close()}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 pt-[5vh] backdrop-blur-sm sm:p-6 sm:pt-[7vh]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-6 py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-accent">
              {t("operar")}
            </p>
            <h2
              id="deploy-title"
              className="mt-1.5 font-display text-[26px] leading-none tracking-tight text-ink"
            >
              {t("Desplegar en MetaTrader 5")}
            </h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-muted">
              {t(strategyName)}{t(". Oryon evalúa las velas cerradas y envía órdenes al bróker a través del puente local.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => close()}
            aria-label={t("Cerrar")}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            ×
          </button>
        </header>

        <div className="flex flex-col gap-5 px-6 py-5">
          {bridgeError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent/[0.04] px-4 py-3 text-[12px] leading-relaxed text-muted">
              <span>{t("MetaTrader 5 no está conectado")}.</span>
              <button
                type="button"
                onClick={() => setMt5Help(true)}
                className="rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-[11px] text-accent transition hover:bg-accent/10"
              >
                {t("Cómo conectarlo")}
              </button>
            </div>
          ) : account ? (
            <div className="rounded-lg border border-line bg-surface-2/40 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[9px] ${
                    isRealAccount
                      ? "border-down/35 bg-down/10 text-down"
                      : "border-accent/35 bg-accent/10 text-accent"
                  }`}
                >
                  {isRealAccount ? t("Cuenta real") : t("Cuenta demo")}
                </span>
                <span>{t("cuenta")} {account.login}</span>
                <span>{account.server}</span>
                <span>
                  {formatNumber(account.balance)} {account.currency}
                </span>
                {account.leverage ? (
                  <span>{t("Apalancamiento")} 1:{account.leverage}</span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted/80">
                {t(
                  "Oryon usa la cuenta abierta en MetaTrader 5. Puedes cambiarla aquí o desde el terminal.",
                )}
              </p>
              <div className="mt-2 flex justify-end">
                <Mt5AccountButton
                  login={account.login}
                  server={account.server}
                  onChanged={() => void loadStatus()}
                />
              </div>
            </div>
          ) : (
            <div className="h-14 animate-pulse rounded-lg bg-surface-2" />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("versión")}
                <FieldHelp
                  text={HELP.deploy.version}
                  label={t("Qué versión se ejecuta")}
                />
              </span>
              <select
                value={versionId}
                onChange={(event) => setVersionId(event.target.value)}
                className="rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              >
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    {t("v")}{version.version}
                    {version.id === defaultVersionId ? t(" · última") : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("Temporalidad")}
                <FieldHelp
                  text={HELP.deploy.timeframe}
                  label={t("Cada cuánto evalúa el bot")}
                />
              </span>
              <select
                value={timeframe}
                onChange={(event) => setTimeframe(event.target.value)}
                data-testid="deploy-timeframe"
                className="rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              >
                {TIMEFRAMES.map((item) => (
                  <option key={item} value={item}>
                    {item.toUpperCase()}
                  </option>
                ))}
              </select>
              <span className="text-[10px] leading-relaxed text-muted/70">
                {t(
                  "El bot evalúa las velas de esta temporalidad. También se usa en el Strategy Tester.",
                )}
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Destino")}
              <FieldHelp
                text={HELP.deploy.mode}
                label={t("Diferencia entre simulación, demo y cuenta real")}
              />
            </span>
            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setDestination("dry")}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  effectiveDestination === "dry"
                    ? "border-accent/50 bg-accent/10 text-accent"
                    : "border-line bg-paper text-muted hover:text-ink"
                }`}
              >
                <span className="block text-[12px] font-medium">
                  {t("Simulación")}
                </span>
                <span className="mt-0.5 block text-[10px] opacity-80">
                  {t("No envía órdenes")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDestination("demo")}
                disabled={!account || isRealAccount}
                className={`rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  effectiveDestination === "demo"
                    ? "border-accent/50 bg-accent/10 text-accent"
                    : "border-line bg-paper text-muted hover:text-ink"
                }`}
              >
                <span className="block text-[12px] font-medium">
                  {t("Cuenta demo")}
                </span>
                <span className="mt-0.5 block text-[10px] opacity-80">
                  {t("Órdenes en demo, sin dinero real")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDestination("real")}
                disabled={!account || !isRealAccount}
                className={`rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  effectiveDestination === "real"
                    ? "border-down/50 bg-down/10 text-down"
                    : "border-line bg-paper text-muted hover:text-ink"
                }`}
              >
                <span className="block text-[12px] font-medium">
                  {t("Cuenta real")}
                </span>
                <span className="mt-0.5 block text-[10px] opacity-80">
                  {t("Órdenes con dinero real")}
                </span>
              </button>
            </div>
            <p className="text-[10.5px] leading-relaxed text-muted">
              {!account
                ? t("Conecta MetaTrader 5 para elegir demo o real.")
                : isRealAccount
                  ? t(
                      "La cuenta conectada es real. Para probar sin dinero, elige Simulación.",
                    )
                  : t(
                      "La cuenta conectada es demo. Para operar en real, cambia de cuenta en MetaTrader 5.",
                    )}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Mercado")}
              <FieldHelp
                text={HELP.deploy.symbol}
                label={t("Qué símbolo del bróker elegir")}
              />
            </span>
            <div className="flex flex-wrap gap-1.5">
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
            <div className="flex flex-wrap gap-1.5">
              {instruments.map((item) => {
                const hint = item.broker;
                const active =
                  normalizeSymbol(symbol) === normalizeSymbol(hint) ||
                  normalizeSymbol(symbol).startsWith(normalizeSymbol(hint));
                return (
                  <button
                    key={item.data}
                    type="button"
                    title={item.label}
                    onClick={() => {
                      setSymbol(hint);
                      setQuery(hint);
                    }}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                      active
                        ? "border-accent/50 bg-accent/10 text-accent"
                        : "border-line/70 bg-paper text-ink/80 hover:border-accent/40 hover:text-accent"
                    }`}
                  >
                    {hint}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("símbolo del bróker")}
              <FieldHelp
                text={HELP.deploy.symbol}
                label={t("Qué símbolo del bróker elegir")}
              />
            </span>
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value.toUpperCase());
                setSymbol(event.target.value.toUpperCase());
              }}
              placeholder={t("EURUSD, XAUUSD…")}
              className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] uppercase text-ink outline-none focus:border-accent/60"
            />
            {symbols.length > 0 ? (
              <div className="mt-1 flex max-h-36 flex-col overflow-y-auto rounded-lg border border-line">
                {symbols.slice(0, 30).map((row) => (
                  <button
                    key={row.name}
                    type="button"
                    onClick={() => {
                      setSymbol(row.name);
                      setQuery(row.name);
                    }}
                    className={`flex items-center justify-between gap-3 border-b border-line/60 px-3 py-1.5 text-left last:border-b-0 ${
                      row.name === symbol
                        ? "bg-accent/10"
                        : "bg-paper hover:bg-surface-2/60"
                    }`}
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
            ) : (
              <p className="text-[10px] text-muted/70">
                {bridgeError
                  ? t("Sin datos del bróker.")
                  : t(
                      "Sin coincidencias. Prueba otro nombre, por ejemplo EURUSD o XAUUSD.",
                    )}
              </p>
            )}
            {symbolMismatch && (
              <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[10px] leading-relaxed text-down">
                {t("Esta estrategia se evalúa sobre")} {displaySymbol(defaultSymbol)}; {symbol} {t("no es una variante de ese símbolo, así que las señales no corresponderían con la orden.")}
              </p>
            )}
            {selected && (
              <p className="font-mono text-[10px] text-muted/80">
                {t("lote mín.")} {selected.volume_min} {t("· paso")} {selected.volume_step} {t("· contrato")} {formatNumber(selected.contract_size, 0)} ·{" "}
                {selected.digits} {t("decimales")}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-2/30 px-4 py-3">
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Tamaño por operación")}
              <FieldHelp
                text={HELP.deploy.risk}
                label={t("Qué es el tamaño por operación")}
              />
            </span>
            <div className="grid grid-cols-3 gap-2">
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
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                    sizingMode === mode
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[10px] text-muted">
                  {sizingMode === "equityPct"
                    ? "% equity"
                    : sizingMode === "fixedAmount"
                      ? t("Importe")
                      : t("Lotes")}
                </span>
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
                <span className="text-[10px] leading-relaxed text-muted/70">
                  {t("El lote se ajusta al mínimo y al paso del bróker.")}
                </span>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                  {t("límite de pérdida diaria (%)")}
                  <FieldHelp
                    text={HELP.deploy.dailyLoss}
                    label={t("Qué es el límite de pérdida diaria")}
                  />
                </span>
                <input
                  value={maxDailyLossPct}
                  onChange={(event) => setMaxDailyLossPct(event.target.value)}
                  inputMode="decimal"
                  className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("Operaciones por señal")}
              </span>
              <div className="flex items-center gap-2">
                <input
                  value={maxOpenPositions}
                  onChange={(event) => setMaxOpenPositions(event.target.value)}
                  inputMode="numeric"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
                <div className="flex flex-wrap gap-1">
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
              </div>
              <span className="text-[10px] leading-relaxed text-muted/70">
                1–50.{" "}
                {t(
                  "Cada señal abrirá hasta ese número de operaciones. El tamaño se reparte entre ellas; con lotes fijos se usa ese lote en cada una.",
                )}
              </span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("Cerrar al alcanzar")} (x)
              </span>
              <div className="flex items-center gap-2">
                <input
                  value={closeAtR}
                  onChange={(event) => setCloseAtR(event.target.value)}
                  inputMode="decimal"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
                />
                <div className="flex gap-1">
                  {["1", "1.5", "2", "3"].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setCloseAtR(value)}
                      className={`rounded-full border px-2 py-1 font-mono text-[9px] transition ${
                        closeAtR === value
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {value} x
                    </button>
                  ))}
                </div>
              </div>
              <span className="text-[10px] leading-relaxed text-muted/70">
                {t(
                  "Multiplica el dinero en riesgo: si arriesgas 1 € y pones 1,2, cierra al ganar 1,2 €. Se aplica al TP de MT5 y a las posiciones abiertas.",
                )}
              </span>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Entrada")}
            </span>
            <select
              value={entryMode}
              onChange={(event) =>
                setEntryMode(event.target.value as "signal" | "everyCandle")
              }
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
            >
              <option value="signal">{t("Señal de la estrategia")}</option>
              <option value="everyCandle">{t("Cada vela (máximo)")}</option>
            </select>
            <span className="text-[10px] leading-relaxed text-muted/70">
              {entryMode === "everyCandle"
                ? t(
                    "En cada vela cerrada abre hasta el máximo de operaciones, sin esperar señal.",
                  )
                : t("Espera la señal de la estrategia.")}
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              {t("Cerrar en pérdida tras (velas)")}
            </span>
            <input
              value={lossTimeStopBars}
              onChange={(event) => setLossTimeStopBars(event.target.value)}
              inputMode="numeric"
              className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
            />
            <span className="text-[10px] leading-relaxed text-muted/70">
              {t(
                "Si tras N velas la posición sigue en pérdidas, se cierra. 0 = desactivado.",
              )}
            </span>
          </label>

          {effectiveDestination !== "dry" && (
            <div
              className={`flex flex-col gap-2 rounded-lg border px-4 py-3 ${
                effectiveDestination === "real"
                  ? "border-down/30 bg-down/5"
                  : "border-accent/30 bg-accent/[0.04]"
              }`}
            >
              <p
                className={`text-[12px] leading-relaxed ${
                  effectiveDestination === "real" ? "text-down" : "text-accent"
                }`}
              >
                {effectiveDestination === "real"
                  ? t(
                      "En cuenta real Oryon enviará órdenes a mercado al bróker con dinero real. Debes autorizarlo explícitamente.",
                    )
                  : t(
                      "En cuenta demo Oryon enviará órdenes a la cuenta demo del bróker. No se arriesga dinero real.",
                    )}
              </p>
              {effectiveDestination === "real" && isRealAccount && (
                <label className="flex items-start gap-2 text-[11px] text-down">
                  <input
                    type="checkbox"
                    checked={allowReal}
                    onChange={(event) => setAllowReal(event.target.checked)}
                    className="mt-0.5"
                  />
                  {t("Permito operar en esta cuenta real bajo mi responsabilidad.")}
                </label>
              )}
              <label
                className={`flex items-start gap-2 text-[11px] ${
                  effectiveDestination === "real" ? "text-down" : "text-accent"
                }`}
              >
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                  className="mt-0.5"
                />
                {effectiveDestination === "real"
                  ? t(
                      "Entiendo que las órdenes llegarán al bróker y que puedo perder dinero.",
                    )
                  : t(
                      "Entiendo que las órdenes llegarán a la cuenta demo del bróker.",
                    )}
              </label>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-[12px] text-down">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-4">
            <p className="max-w-sm text-[10px] leading-relaxed text-muted/80">
              {effectiveDestination === "dry"
                ? t(
                    "La simulación usa precios y especificaciones reales del bróker, pero no envía órdenes.",
                  )
                : effectiveDestination === "demo"
                  ? t(
                      "Las órdenes saldrán a tu cuenta demo en cuanto haya señal en una vela cerrada.",
                    )
                  : t(
                      "Las órdenes saldrán a tu cuenta real en cuanto haya señal en una vela cerrada.",
                    )}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => close()}
                className="rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:text-ink"
              >
                {t("Cancelar")}
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!canSubmit}
                data-testid="deploy-submit"
                className={`rounded-full px-5 py-2 text-[12px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  effectiveDestination === "real"
                    ? "bg-down text-paper hover:bg-down/90"
                    : "bg-accent text-paper hover:bg-accent/90"
                }`}
              >
                {submitting ? t("Creando…") : t("Crear despliegue")}
              </button>
            </div>
          </div>
        </div>

        <Mt5HelpDialog
          open={mt5Help}
          onClose={() => setMt5Help(false)}
          onReady={() => void loadStatus()}
        />
      </div>
    </div>,
    document.body,
  );
}
