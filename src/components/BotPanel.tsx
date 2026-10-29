"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlgoTradingButton } from "@/components/AlgoTradingButton";
import { FieldHelp } from "@/components/FieldHelp";
import { PageHelp } from "@/components/PageHelp";
import { formatNumber } from "@/lib/format";
import { HELP } from "@/lib/ui/help";

export interface BotStrategyOption {
  strategyId: string;
  versionId: string;
  name: string;
  symbol: string;
  timeframe: string;
  description: string;
}

export interface BotMarketOption {
  data: string;
  label: string;
  group: string;
  broker: string;
  available: boolean;
  reason: string;
}

export interface BotGroupView {
  name: string;
  symbols: string[];
  running: number;
  total: number;
  openPositions: number;
  closedPnl: number;
}

export interface BotAccountView {
  ok: boolean;
  error: string;
  login: number | null;
  server: string;
  balance: number | null;
  currency: string;
  demo: boolean;
  tradeAllowed: boolean;
}

type Result = {
  ok: boolean;
  started?: string[];
  reused?: string[];
  invalid?: Array<{ symbol: string; reason: string }>;
  errors?: Array<{ symbol: string; reason: string }>;
  error?: string;
  riskPerSymbol?: number;
};

export function BotPanel({
  strategies,
  markets,
  bots,
  account,
}: {
  strategies: BotStrategyOption[];
  markets: BotMarketOption[];
  bots: BotGroupView[];
  account: BotAccountView;
}) {
  const router = useRouter();
  const [versionId, setVersionId] = useState(strategies[0]?.versionId ?? "");
  const [selected, setSelected] = useState<string[]>(() =>
    markets.filter((market) => market.available).map((market) => market.data),
  );
  const [totalRisk, setTotalRisk] = useState(3);
  const [dailyLoss, setDailyLoss] = useState(3);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState("");

  const strategy = strategies.find((item) => item.versionId === versionId);
  const available = markets.filter((market) => market.available);
  const chosen = markets.filter(
    (market) => market.available && selected.includes(market.data),
  );
  const perSymbol = chosen.length > 0 ? totalRisk / chosen.length : 0;

  const grouped = useMemo(() => {
    const groups = new Map<string, BotMarketOption[]>();
    for (const market of markets) {
      const list = groups.get(market.group) ?? [];
      list.push(market);
      groups.set(market.group, list);
    }
    return [...groups.entries()];
  }, [markets]);

  const canRun =
    Boolean(strategy) &&
    chosen.length > 0 &&
    account.ok &&
    account.demo &&
    account.tradeAllowed;

  const toggle = (data: string) => {
    setSelected((current) =>
      current.includes(data)
        ? current.filter((item) => item !== data)
        : [...current, data],
    );
  };

  const activate = async () => {
    if (!strategy || !canRun) return;
    setBusy(true);
    setResult(null);
    setMessage("");
    try {
      const response = await fetch("/api/live/bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId: strategy.versionId,
          symbols: chosen.map((market) => market.broker),
          riskPct: totalRisk,
          maxDailyLossPct: dailyLoss,
        }),
      });
      const payload = (await response.json()) as Result;
      setResult(payload);
      if (payload.ok) {
        setMessage(
          `Piloto activo en ${payload.started?.length ?? 0} mercado${
            (payload.started?.length ?? 0) === 1 ? "" : "s"
          }.`,
        );
        router.refresh();
      }
    } catch {
      setResult({ ok: false, error: "No se pudo contactar con Oryon." });
    } finally {
      setBusy(false);
    }
  };

  const stopBot = async (name: string) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/live/bot/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botName: name }),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        stopped?: number;
        error?: string;
      };
      setMessage(
        payload.ok
          ? `Piloto detenido (${payload.stopped ?? 0} mercados).`
          : payload.error ?? "No se pudo detener el piloto.",
      );
      router.refresh();
    } catch {
      setMessage("No se pudo contactar con Oryon.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHelp
        title="Un piloto que vigila todos los mercados por ti"
        intro="Elige una estrategia, marca los mercados y Oryon crea un despliegue por cada uno. Todos comparten reglas, freno diario y reparten el riesgo entre ellos. Solo funciona en cuentas demo."
        items={[
          {
            title: "Una estrategia, varios mercados",
            body: "Las reglas e indicadores no cambian; se aplican al precio de cada mercado elegido. Si una estrategia se creó para el oro, el piloto puede probarla también en el euro o la plata.",
          },
          {
            title: "Riesgo repartido",
            body: "El riesgo total se divide entre los mercados activos. Con 3 % y seis mercados, cada posición arriesga un 0,5 % del capital.",
          },
          {
            title: "Freno común",
            body: "Si el conjunto del piloto pierde el porcentaje diario configurado, cierra lo abierto y detiene todos sus mercados a la vez.",
          },
          {
            title: "Qué necesita",
            body: "MetaTrader 5 abierto, trading algorítmico activo y el puente local en marcha. Oryon revisa cada vela cerrada; no entra a medio camino de una vela.",
          },
        ]}
        note="El piloto solo opera en demo. Las cuentas reales quedan bloqueadas por diseño."
      />

      {!account.ok && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          Sin conexión con MetaTrader 5. {account.error} Abre el terminal y
          comprueba que el puente está en marcha.
        </div>
      )}
      {account.ok && !account.demo && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          La cuenta conectada no es demo. El piloto automático está bloqueado en
          cuentas reales; cambia de cuenta en MetaTrader 5.
        </div>
      )}
      {account.ok && account.demo && !account.tradeAllowed && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          El trading algorítmico está apagado en MetaTrader 5. Oryon puede
          encenderlo solo: cierra MT5, lo vuelve a abrir con la opción activa y
          lo comprueba. También puedes pulsar el botón «Trading algorítmico» de
          la barra de herramientas.
          <AlgoTradingButton onDone={() => window.location.reload()} />
        </div>
      )}

      {bots.length > 0 && (
        <section className="mt-6">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Pilotos creados
          </h2>
          <div className="mt-3 grid gap-3">
            {bots.map((bot) => (
              <div
                key={bot.name}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-[20px] leading-none text-ink">
                    {bot.name}
                  </p>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    {bot.running}/{bot.total} en marcha ·{" "}
                    {bot.openPositions} posición
                    {bot.openPositions === 1 ? "" : "es"} abierta
                    {bot.openPositions === 1 ? "" : "s"} · cerrado{" "}
                    {formatNumber(bot.closedPnl)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-muted/70">
                    {bot.symbols.join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => stopBot(bot.name)}
                  disabled={busy}
                  className="rounded-full border border-down/40 bg-down/5 px-4 py-2 text-[12px] text-down transition hover:border-down/70 disabled:opacity-50"
                >
                  Detener piloto
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            1 · estrategia
          </h2>
          {strategies.length === 0 ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              Todavía no hay estrategias guardadas. Crea una en el laboratorio y
              vuelve aquí.
            </p>
          ) : (
            <div className="mt-3">
              <select
                value={versionId}
                onChange={(event) => setVersionId(event.target.value)}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              >
                {strategies.map((item) => (
                  <option key={item.versionId} value={item.versionId}>
                    {item.name} · {item.symbol} · {item.timeframe}
                  </option>
                ))}
              </select>
              {strategy && (
                <p className="mt-3 text-[12px] leading-[1.7] text-muted">
                  {strategy.description}
                </p>
              )}
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">
                temporalidad {strategy?.timeframe ?? "—"} · se aplica a todos los
                mercados marcados
              </p>
            </div>
          )}
        </section>

        <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            2 · riesgo
            <FieldHelp
              text={HELP.bot.risk}
              label="Cómo se reparte el riesgo entre mercados"
            />
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                riesgo total (%)
                <FieldHelp
                  text={HELP.bot.totalRisk}
                  label="Qué es el riesgo total del piloto"
                />
              </span>
              <input
                type="number"
                min={0.1}
                max={20}
                step={0.5}
                value={totalRisk}
                onChange={(event) => setTotalRisk(Number(event.target.value))}
                className="rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                pérdida diaria (%)
                <FieldHelp
                  text={HELP.bot.dailyLoss}
                  label="Qué es el freno diario del piloto"
                />
              </span>
              <input
                type="number"
                min={0.1}
                max={20}
                step={0.5}
                value={dailyLoss}
                onChange={(event) => setDailyLoss(Number(event.target.value))}
                className="rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              />
            </label>
          </div>
          <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted/80">
            {chosen.length === 0
              ? "Marca al menos un mercado."
              : `${chosen.length} mercado${chosen.length === 1 ? "" : "s"} · ${formatNumber(
                  perSymbol,
                  2,
                )} % de riesgo en cada uno`}
          </p>
        </section>
      </div>

      <section className="card-shadow-sm mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            3 · mercados
            <FieldHelp
              text={HELP.bot.markets}
              label="Qué mercados puede vigilar el piloto"
            />
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelected(available.map((market) => market.data))}
              className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-accent/40 hover:text-ink"
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-accent/40 hover:text-ink"
            >
              Ninguno
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {grouped.map(([group, items]) => (
            <div key={group}>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {group}
              </p>
              <div className="mt-2 flex flex-col gap-1.5">
                {items.map((market) => {
                  const active = selected.includes(market.data);
                  return (
                    <button
                      key={market.data}
                      type="button"
                      disabled={!market.available}
                      onClick={() => toggle(market.data)}
                      title={market.available ? market.broker : market.reason}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-[11.5px] transition ${
                        !market.available
                          ? "cursor-not-allowed border-line/50 text-muted/40"
                          : active
                            ? "border-accent/45 bg-accent/[0.06] text-ink"
                            : "border-line text-muted hover:border-accent/30 hover:text-ink"
                      }`}
                    >
                      <span className="truncate">{market.label}</span>
                      <span className="shrink-0 font-mono text-[9px] text-muted/60">
                        {market.available ? market.broker : "no disponible"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={activate}
          disabled={!canRun || busy}
          className="rounded-full bg-accent px-6 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Trabajando…" : "Activar piloto en demo"}
        </button>
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">
          {account.ok && account.demo
            ? `${account.login} · ${account.server} · ${formatNumber(
                account.balance ?? 0,
              )} ${account.currency}`
            : "sin cuenta demo conectada"}
        </p>
      </div>

      {result && !result.ok && (
        <div className="mt-4 rounded-lg border border-down/40 bg-down/5 px-4 py-3 text-[12px] leading-relaxed text-down">
          {result.error ?? "No se pudo activar el piloto."}
          {result.invalid && result.invalid.length > 0 && (
            <ul className="mt-2 list-inside list-disc font-mono text-[10.5px]">
              {result.invalid.map((item) => (
                <li key={item.symbol}>
                  {item.symbol}: {item.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {result?.ok && (
        <div className="mt-4 rounded-lg border border-up/40 bg-up/5 px-4 py-3 text-[12px] leading-relaxed text-ink">
          {message}
          {result.invalid && result.invalid.length > 0 && (
            <p className="mt-2 text-[11px] text-muted">
              Se omitieron:{" "}
              {result.invalid
                .map((item) => `${item.symbol} (${item.reason})`)
                .join(", ")}
              .
            </p>
          )}
          {result.errors && result.errors.length > 0 && (
            <p className="mt-2 text-[11px] text-down">
              {result.errors
                .map((item) => `${item.symbol}: ${item.reason}`)
                .join(" · ")}
            </p>
          )}
        </div>
      )}
      {message && (!result || !result.ok) && (
        <p className="mt-3 text-[12px] text-muted">{message}</p>
      )}
    </>
  );
}
