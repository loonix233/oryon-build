"use client";

import { useCallback, useEffect, useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";
import { MARKET_UNIVERSE } from "@/lib/live/symbols";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

interface Config {
  enabled: boolean;
  versionId: string;
  strategyName: string;
  symbols: string[];
  riskPct: number;
  maxDailyLossPct: number;
  updatedAt: string | null;
}

interface Status {
  online: boolean;
  lastSeenAt: string | null;
  host: string;
  account: string;
  equity: number;
  running: Array<{
    symbol: string;
    status: string;
    lastTickAt: string;
    openOrders: number;
    lastError: string;
  }>;
  lastError: string;
}

interface Strategy {
  versionId: string;
  strategyName: string;
  version: number;
  symbol: string;
  timeframe: string;
}

interface Payload {
  ok: boolean;
  error?: string;
  config: Config;
  status: Status;
  strategies: Strategy[];
}

const GROUP_ORDER = ["Divisas", "Metales", "Índices", "Cripto"];

export function RunnerPanel() {
  const t = useT();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pairCode, setPairCode] = useState("");
  const [pairMessage, setPairMessage] = useState("");

  const [versionId, setVersionId] = useState("");
  const [symbols, setSymbols] = useState<string[]>([]);
  const [riskPct, setRiskPct] = useState(3);
  const [maxDailyLossPct, setMaxDailyLossPct] = useState(3);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/runner/config", { cache: "no-store" });
      const data = (await response.json()) as Payload;
      if (!data.ok) throw new Error(data.error ?? "No se pudo cargar.");
      setPayload(data);
      setVersionId(data.config.versionId);
      setSymbols(data.config.symbols);
      setRiskPct(data.config.riskPct);
      setMaxDailyLossPct(data.config.maxDailyLossPct);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo cargar el control remoto.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // La primera carga va diferida para no encadenar renderizados dentro del
    // propio efecto; después se refresca cada 20 s.
    const kick = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 20_000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [load]);

  const save = async (enabled: boolean) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/runner/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          versionId,
          symbols,
          riskPct,
          maxDailyLossPct,
        }),
      });
      const data = (await response.json()) as Payload;
      if (!response.ok || !data.ok) {
        throw new Error(data.error ?? "No se pudo guardar.");
      }
      setPayload(data);
      setNotice(
        enabled
          ? "Orden enviada. Tu PC la aplicará en menos de 20 segundos."
          : "Bot detenido. Tu PC cerrará sus posiciones.",
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar la orden.",
      );
    } finally {
      setSaving(false);
    }
  };

  const createPairCode = async () => {
    setPairMessage("");
    setError("");
    try {
      const response = await fetch("/api/runner/pair", { method: "POST" });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; code?: string; error?: string }
        | null;
      if (!response.ok || !data?.ok || !data.code) {
        throw new Error(data?.error ?? "No se pudo generar el código.");
      }
      setPairCode(data.code);
      setPairMessage("");
    } catch (pairError) {
      setError(
        pairError instanceof Error
          ? pairError.message
          : "No se pudo generar el código.",
      );
    }
  };

  const copyPairCode = async () => {
    try {
      await navigator.clipboard.writeText(pairCode);
      setPairMessage("Código copiado.");
    } catch {
      setPairMessage("Cópialo a mano: el navegador no deja usar el portapapeles.");
    }
  };

  const toggleSymbol = (symbol: string) => {
    setSymbols((current) =>
      current.includes(symbol)
        ? current.filter((item) => item !== symbol)
        : [...current, symbol],
    );
  };

  const config = payload?.config;
  const status = payload?.status;
  const strategies = payload?.strategies ?? [];

  const groups = GROUP_ORDER.map((group) => ({
    group,
    markets: MARKET_UNIVERSE.filter((market) => market.group === group),
  })).filter((item) => item.markets.length > 0);

  return (
    <section className="mb-6 rounded-xl border border-line bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          {/* Un <details> dentro de <p> rompe el HTML y desajusta la hidratación. */}
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            {t("Control remoto")}
            <FieldHelp text={HELP.runner.what} label={t("Cómo funciona")} />
          </span>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            {t("Tu PC ejecuta lo que ordenes aquí")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-muted">
            {t("La web no puede hablar con MetaTrader 5. Deja la orden aquí y Oryon en tu PC la aplica en menos de 20 segundos, siempre en demo.")}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-[11px]">
          <span
            className={`mr-2 inline-block h-2 w-2 rounded-full ${
              status?.online ? "bg-accent" : "bg-muted/50"
            }`}
          />
          {status?.online ? t("PC conectado") : t("PC sin conexión")}
          {status?.account ? (
            <p className="mt-1 font-mono text-[10px] text-muted">
              {status.account} · {status.equity.toFixed(2)}
            </p>
          ) : null}
          {!status?.online && status?.lastSeenAt ? (
            <p className="mt-1 font-mono text-[10px] text-muted">
              {t("Última señal:")}{" "}
              {new Date(status.lastSeenAt).toLocaleString("es-ES")}
            </p>
          ) : null}
        </div>
      </header>

      {!loading && !status?.online ? (
        <div className="mt-4 rounded-lg border border-line bg-surface-2/40 px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            {t("¿Primera vez?")}
          </p>
          <p className="mt-1 text-[12px] leading-[1.7] text-muted">
            {t("Vincula el PC una sola vez: genera un código aquí y pégalo en Oryon → Piloto automático → «Vincular este PC».")}
          </p>
          {pairCode ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="rounded-md border border-accent/40 bg-accent/5 px-3 py-1.5 font-mono text-[18px] tracking-[0.3em] text-accent">
                {pairCode}
              </span>
              <button
                type="button"
                onClick={() => void copyPairCode()}
                className="rounded-full border border-line px-3 py-1 text-[11px] text-muted transition hover:border-accent/40 hover:text-ink"
              >
                {t("Copiar")}
              </button>
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                {t("caduca en 10 minutos · un solo uso")}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void createPairCode()}
              className="mt-3 rounded-full border border-line px-4 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Generar código de vinculación")}
            </button>
          )}
          {pairMessage ? (
            <p className="mt-2 text-[11px] text-accent">{pairMessage}</p>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <p className="py-8 text-center text-[12px] text-muted">{t("Cargando…")}</p>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                {t("Estrategia del PC")}
                <FieldHelp text={HELP.runner.strategy} label={t("Qué estrategias aparecen")} />
              </span>
              <select
                value={versionId}
                onChange={(event) => setVersionId(event.target.value)}
                className="field"
              >
                <option value="">{t("Elige una estrategia…")}</option>
                {strategies.map((strategy) => (
                  <option key={strategy.versionId} value={strategy.versionId}>
                    {t(strategy.strategyName)} {t("· v")}{strategy.version} ·{" "}
                    {strategy.symbol} {strategy.timeframe.toUpperCase()}
                  </option>
                ))}
              </select>
              {strategies.length === 0 ? (
                <span className="text-[11px] text-muted">
                  {t("Abre Oryon en tu PC: publicará aquí sus estrategias.")}
                </span>
              ) : null}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  {t("Riesgo total %")}
                  <FieldHelp text={HELP.runner.risk} label={t("Cómo se reparte el riesgo")} />
                </span>
                <input
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={riskPct}
                  onChange={(event) => setRiskPct(Number(event.target.value))}
                  className="field font-mono"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  {t("Freno diario %")}
                  <FieldHelp text={HELP.runner.dailyLoss} label={t("Qué hace el freno diario")} />
                </span>
                <input
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={maxDailyLossPct}
                  onChange={(event) =>
                    setMaxDailyLossPct(Number(event.target.value))
                  }
                  className="field font-mono"
                />
              </label>
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
              {t("Mercados")}
              <FieldHelp text={HELP.runner.markets} label={t("Qué mercados puedo elegir")} />
            </span>
            <div className="mt-2 flex flex-col gap-3">
              {groups.map(({ group, markets }) => (
                <div key={group}>
                  <p className="mb-1 text-[10px] uppercase tracking-[0.14em] text-muted/80">
                    {group}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {markets.map((market) => {
                      const active = symbols.includes(market.data);
                      return (
                        <button
                          key={market.data}
                          type="button"
                          onClick={() => toggleSymbol(market.data)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                            active
                              ? "border-accent bg-accent/10 text-accent"
                              : "border-line text-muted hover:border-accent/40 hover:text-ink"
                          }`}
                        >
                          {market.data}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error ? (
            <p className="rounded-md border border-down/30 bg-down/5 px-3 py-2 text-[11px] text-down">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-[11px] text-accent">
              {notice}
            </p>
          ) : null}
          {status?.lastError ? (
            <p className="rounded-md border border-line bg-surface-2/50 px-3 py-2 text-[11px] text-muted">
              {t("Último aviso del PC:")} {status.lastError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void save(true)}
              disabled={saving || !status?.online}
              className="rounded-full bg-accent px-5 py-2 text-[12px] text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {config?.enabled ? t("Actualizar bot") : t("Activar bot en mi PC")}
            </button>
            <button
              type="button"
              onClick={() => void save(false)}
              disabled={saving || !config?.enabled}
              className="rounded-full border border-line px-5 py-2 text-[12px] text-ink transition hover:border-down/40 hover:text-down disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("Detener")}
            </button>
            <span className="flex items-center gap-1 text-[11px] text-muted">
              {config?.enabled ? t("Piloto activo") : t("Piloto parado")}
              <FieldHelp text={HELP.runner.stop} label={t("Qué hace detener")} />
            </span>
          </div>

          {status && status.running.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-surface-2/50 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                  <tr>
                    <th className="px-3 py-2">{t("Mercado")}</th>
                    <th className="px-3 py-2">{t("Estado")}</th>
                    <th className="px-3 py-2">{t("Último ciclo")}</th>
                    <th className="px-3 py-2">{t("Abiertas")}</th>
                  </tr>
                </thead>
                <tbody>
                  {status.running.map((row) => (
                    <tr key={row.symbol} className="border-t border-line/60">
                      <td className="px-3 py-2 font-mono">{row.symbol}</td>
                      <td className="px-3 py-2">{row.status}</td>
                      <td className="px-3 py-2 font-mono text-muted">
                        {row.lastTickAt
                          ? new Date(row.lastTickAt).toLocaleTimeString("es-ES")
                          : "—"}
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {row.openOrders}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
