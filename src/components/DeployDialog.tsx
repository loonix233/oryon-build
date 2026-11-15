"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { symbolMatchesStrategy } from "@/lib/live/symbols";
import { useRouter } from "next/navigation";
import { formatNumber } from "@/lib/format";
import { FieldHelp } from "@/components/FieldHelp";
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
}

interface DeployDialogProps {
  versions: Array<{ id: string; version: number }>;
  defaultVersionId: string;
  defaultSymbol: string;
  defaultRiskPct: number;
  strategyName: string;
}

type Mode = "dry" | "live";

export function DeployDialog({
  versions,
  defaultVersionId,
  defaultSymbol,
  defaultRiskPct,
  strategyName,
}: DeployDialogProps) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [versionId, setVersionId] = useState(defaultVersionId);
  const [mode, setMode] = useState<Mode>("dry");
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [query, setQuery] = useState(defaultSymbol);
  const [riskPct, setRiskPct] = useState(
    String(Math.max(0.01, Math.min(100, defaultRiskPct || 1))),
  );
  const [maxDailyLossPct, setMaxDailyLossPct] = useState("3");
  const [allowReal, setAllowReal] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [symbols, setSymbols] = useState<SymbolRow[]>([]);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [bridgeError, setBridgeError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setAccount(null);
        setBridgeError(payload.error ?? "El puente de MT5 no responde.");
        return;
      }
      setAccount(payload.health.account as AccountInfo);
      setBridgeError("");
    } catch {
      setAccount(null);
      setBridgeError("No se pudo contactar con el puente de MT5.");
    }
  }, []);

  const searchSymbols = useCallback(async (value: string) => {
    try {
      const response = await fetch(
        `/api/live/symbols?q=${encodeURIComponent(value)}`,
        { cache: "no-store" },
      );
      const payload = await response.json();
      setSymbols(response.ok && payload.ok ? (payload.symbols as SymbolRow[]) : []);
      if (!response.ok) {
        setBridgeError(payload.error ?? "El puente de MT5 no responde.");
      }
    } catch {
      setSymbols([]);
    }
  }, []);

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

  const isRealAccount = account !== null && account.trade_mode !== 0;
  const symbolMismatch =
    symbol.trim().length > 0 && !symbolMatchesStrategy(defaultSymbol, symbol);
  const canSubmit =
    !submitting &&
    !symbolMismatch &&
    symbol.trim().length > 0 &&
    (mode === "dry" ||
      (!bridgeError && accepted && (!isRealAccount || allowReal)));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadStatus();
          void searchSymbols(defaultSymbol);
        }}
        data-testid="deploy-open"
        className="rounded-full border border-accent/40 bg-accent/5 px-5 py-2 text-[12px] font-medium text-accent transition hover:bg-accent/10"
      >
        {t("Crear despliegue")}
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
          riskPct: Number(riskPct.replace(",", ".")),
          maxDailyLossPct: Number(maxDailyLossPct.replace(",", ".")),
          allowReal: mode === "live" && allowReal,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "No se pudo crear el despliegue.");
        return;
      }
      setOpen(false);
      router.push(`/operar/${payload.id}`);
    } catch {
      setError(t("No se pudo crear el despliegue."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
      onClick={() => setOpen(false)}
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
              {t("Crear despliegue")}
            </h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-muted">
              {t(strategyName)}{t(". En simulación se ejecuta en la nube, sin la app. En real envía órdenes al bróker a través del puente local.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("Cerrar")}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            ×
          </button>
        </header>

        <div className="flex flex-col gap-5 px-6 py-5">
          {bridgeError ? (
            mode === "dry" ? (
              <div className="rounded-lg border border-accent/25 bg-accent/[0.04] px-4 py-3 text-[12px] leading-relaxed text-muted">
                {t(
                  "La simulación se ejecuta en la nube y no necesita la app. Puedes crear el despliegue ahora; las órdenes reales sí requieren MetaTrader 5.",
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-[12px] leading-relaxed text-down">
                {bridgeError} {t("Arranca el puente con")}{" "}
                <code className="font-mono text-[11px]">{t("npm run mt5:bridge")}</code>{" "}
                {t("y abre MetaTrader 5.")}
              </div>
            )
          ) : account ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border border-line bg-surface-2/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span>{t("cuenta")} {account.login}</span>
              <span>{account.server}</span>
              <span className={isRealAccount ? "text-down" : "text-accent"}>
                {isRealAccount ? t("cuenta real") : t("cuenta demo")}
              </span>
              <span>
                {formatNumber(account.balance)} {account.currency}
              </span>
            </div>
          ) : (
            <div className="h-10 animate-pulse rounded-lg bg-surface-2" />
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

            <div className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("modo")}
                <FieldHelp
                  text={HELP.deploy.mode}
                  label={t("Diferencia entre simulación y órdenes reales")}
                />
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("dry")}
                  className={`rounded-lg border px-3 py-2 text-[12px] transition ${
                    mode === "dry"
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {t("Simulación")}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`rounded-lg border px-3 py-2 text-[12px] transition ${
                    mode === "live"
                      ? "border-down/50 bg-down/10 text-down"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {t("Órdenes reales")}
                </button>
              </div>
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
                  ? mode === "dry"
                    ? t(
                        "Simulación en la nube: se usará el símbolo de la estrategia.",
                      )
                    : t("Sin datos del bróker.")
                  : t(
                      "Sin coincidencias. Prueba otro nombre, por ejemplo EURUSD o XAUUSD.",
                    )}
              </p>
            )}
            {symbolMismatch && (
              <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[10px] leading-relaxed text-down">
                {t("Esta estrategia se evalúa sobre")} {defaultSymbol}; {symbol} {t("no es una variante de ese símbolo, así que las señales no corresponderían con la orden.")}
              </p>
            )}
            {selected && (
              <p className="font-mono text-[10px] text-muted/80">
                {t("lote mín.")} {selected.volume_min} {t("· paso")} {selected.volume_step} {t("· contrato")} {formatNumber(selected.contract_size, 0)} ·{" "}
                {selected.digits} {t("decimales")}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("tamaño por operación (% del equity)")}
                <FieldHelp
                  text={HELP.deploy.risk}
                  label={t("Qué es el tamaño por operación")}
                />
              </span>
              <input
                value={riskPct}
                onChange={(event) => setRiskPct(event.target.value)}
                inputMode="decimal"
                className="rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/60"
              />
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

          {mode === "live" && (
            <div className="flex flex-col gap-2 rounded-lg border border-down/30 bg-down/5 px-4 py-3">
              <p className="text-[12px] leading-relaxed text-down">
                {t("En modo real Oryon enviará órdenes a mercado al bróker. Si la cuenta no es demo, además debes autorizarla explícitamente.")}
              </p>
              {isRealAccount && (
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
              <label className="flex items-start gap-2 text-[11px] text-down">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                  className="mt-0.5"
                />
                {t("Entiendo que las órdenes llegarán al bróker y que puedo perder dinero.")}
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
              {mode === "dry"
                ? t(
                    "La simulación usa precios y especificaciones reales del bróker, pero no envía órdenes.",
                  )
                : t(
                    "Las órdenes saldrán al bróker en cuanto haya señal en una vela cerrada.",
                  )}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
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
                  mode === "live"
                    ? "bg-down text-paper hover:bg-down/90"
                    : "bg-accent text-paper hover:bg-accent/90"
                }`}
              >
                {submitting ? t("Creando…") : t("Crear despliegue")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
