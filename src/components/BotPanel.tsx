"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlgoTradingButton } from "@/components/AlgoTradingButton";
import { FieldHelp } from "@/components/FieldHelp";
import { PageHelp } from "@/components/PageHelp";
import { RenameBotButton } from "@/components/RenameBotButton";
import { formatDateTime, formatNumber } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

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
  lastTickAt: string | null;
  lastError: string;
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
  const t = useT();
  const router = useRouter();
  const [versionId, setVersionId] = useState(strategies[0]?.versionId ?? "");
  const [selected, setSelected] = useState<string[]>([]);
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
        const started = payload.started?.length ?? 0;
        setMessage(
          `${t("Piloto activo en")} ${started} ${
            started === 1 ? t("mercado") : t("mercados")
          }.`,
        );
        router.refresh();
      }
    } catch {
      setResult({ ok: false, error: t("No se pudo contactar con Oryon.") });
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
          ? `${t("Piloto detenido")} (${payload.stopped ?? 0} ${t(
              (payload.stopped ?? 0) === 1 ? "mercado" : "mercados",
            )}).`
          : payload.error ?? t("No se pudo detener el piloto."),
      );
      router.refresh();
    } catch {
      setMessage(t("No se pudo contactar con Oryon."));
    } finally {
      setBusy(false);
    }
  };

  const resumeBot = async (name: string) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/live/bot/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botName: name }),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        started?: number;
        errors?: string[];
        error?: string;
      };
      setMessage(
        payload.ok
          ? `${t("Piloto reanudado")} (${payload.started ?? 0} ${t(
              (payload.started ?? 0) === 1 ? "mercado" : "mercados",
            )}).`
          : payload.error ??
              payload.errors?.[0] ??
              t("No se pudo reanudar el piloto."),
      );
      router.refresh();
    } catch {
      setMessage(t("No se pudo contactar con Oryon."));
    } finally {
      setBusy(false);
    }
  };

  const deleteBot = async (name?: string) => {
    const label = name
      ? t(
          "¿Eliminar el piloto «{name}»? Se detendrá y se borrarán sus despliegues.",
        ).replace("{name}", name)
      : t(
          "¿Eliminar todos los pilotos creados? Se detendrán y se borrarán sus despliegues.",
        );

    if (!window.confirm(label)) return;

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/live/bot${name ? `?botName=${encodeURIComponent(name)}` : ""}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            deleted?: number;
            errors?: string[];
            error?: string;
          }
        | null;

      if (!response.ok || !payload?.ok) {
        throw new Error(
          payload?.error ??
            payload?.errors?.[0] ??
            t("No se pudo eliminar el piloto."),
        );
      }

      setMessage(name ? t("Piloto eliminado.") : t("Pilotos eliminados."));
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : t("No se pudo eliminar el piloto."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHelp
        title={t("Un piloto que vigila todos los mercados por ti")}
        intro={t("Elige una estrategia, marca los mercados y Oryon crea un despliegue por cada uno. Todos comparten reglas, freno diario y reparten el riesgo entre ellos. Solo funciona en cuentas demo.")}
        items={[
          {
            title: t("Una estrategia, varios mercados"),
            body: t("Las reglas e indicadores no cambian; se aplican al precio de cada mercado elegido. Si una estrategia se creó para el oro, el piloto puede probarla también en el euro o la plata."),
          },
          {
            title: t("Riesgo repartido"),
            body: t("El riesgo total se divide entre los mercados activos. Con 3 % y seis mercados, cada posición arriesga un 0,5 % del capital."),
          },
          {
            title: t("Freno común"),
            body: t("Si el conjunto del piloto pierde el porcentaje diario configurado, cierra lo abierto y detiene todos sus mercados a la vez."),
          },
          {
            title: t("Qué necesita"),
            body: t("MetaTrader 5 abierto, trading algorítmico activo y el puente local en marcha. Oryon revisa cada vela cerrada; no entra a medio camino de una vela."),
          },
        ]}
        note={t("El piloto solo opera en demo. Las cuentas reales quedan bloqueadas por diseño.")}
      />

      {!account.ok && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          {t("Sin conexión con MetaTrader 5.")} {account.error} {t("Abre el terminal y comprueba que el puente está en marcha.")}
        </div>
      )}
      {account.ok && !account.demo && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          {t("La cuenta conectada no es demo. El piloto automático está bloqueado en cuentas reales; cambia de cuenta en MetaTrader 5.")}
        </div>
      )}
      {account.ok && account.demo && !account.tradeAllowed && (
        <div className="mt-5 rounded-xl border border-down/40 bg-down/5 px-5 py-4 text-[12px] leading-relaxed text-down">
          {t("El trading algorítmico está apagado en MetaTrader 5. Oryon puede encenderlo solo: cierra MT5, lo vuelve a abrir con la opción activa y lo comprueba. También puedes pulsar el botón «Trading algorítmico» de la barra de herramientas.")}
          <AlgoTradingButton onDone={() => window.location.reload()} />
        </div>
      )}

      {bots.length > 0 && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                {t("Pilotos creados")}
              </h2>
              <p className="mt-1 text-[11px] text-muted">
                {bots.length}{" "}
                {bots.length === 1 ? t("piloto") : t("pilotos")} ·{" "}
                {bots.filter((bot) => bot.running > 0).length}{" "}
                {t("en marcha")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void deleteBot()}
              disabled={busy}
              className="rounded-full border border-down/40 bg-down/5 px-3 py-1 text-[10.5px] text-down transition hover:border-down/70 hover:bg-down/10 disabled:opacity-50"
            >
              {busy ? t("Eliminando…") : t("Eliminar todos")}
            </button>
          </div>
          <div className="mt-3 grid gap-3">
            {bots.map((bot) => {
              const complete = bot.running === bot.total;
              const partial = bot.running > 0 && bot.running < bot.total;
              const statusLabel = complete
                ? t("En marcha")
                : partial
                  ? t("Parcial")
                  : t("Detenido");
              const statusClass = complete
                ? "border-up/40 bg-up/10 text-up"
                : partial
                  ? "border-accent-2/40 bg-accent-2/10 text-accent-2"
                  : "border-line bg-surface-2 text-muted";

              return (
                <div
                  key={bot.name}
                  className="rounded-xl border border-line bg-surface px-5 py-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 break-words font-display text-[20px] leading-none text-ink">
                          {bot.name}
                        </p>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${statusClass}`}
                        >
                          {statusLabel}
                        </span>
                        <RenameBotButton
                          kind="pilot"
                          target={bot.name}
                          currentName={bot.name}
                          compact
                        />
                      </div>
                      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                        {bot.running}/{bot.total} {t("en marcha ·")}{" "}
                        {bot.openPositions}{" "}
                        {bot.openPositions === 1
                          ? t("posición abierta")
                          : t("posiciones abiertas")} {t("· cerrado")}{" "}
                        {formatNumber(bot.closedPnl)}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-muted/70">
                        {bot.symbols.join(" · ")}
                      </p>
                      {bot.lastTickAt ? (
                        <p className="mt-1 font-mono text-[9.5px] text-muted/60">
                          {t("Último ciclo")}{" "}
                          {formatDateTime(new Date(bot.lastTickAt))}
                        </p>
                      ) : null}
                      {bot.lastError ? (
                        <p className="mt-2 line-clamp-2 rounded-md border border-down/20 bg-down/5 px-2.5 py-1.5 text-[10px] leading-relaxed text-down">
                          {bot.lastError}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap shrink-0 items-center gap-2">
                      {bot.running > 0 ? (
                        <button
                          type="button"
                          onClick={() => stopBot(bot.name)}
                          disabled={busy}
                          className="rounded-full border border-down/40 bg-down/5 px-4 py-2 text-[12px] text-down transition hover:border-down/70 disabled:opacity-50"
                        >
                          {t("Detener piloto")}
                        </button>
                      ) : null}
                      {bot.running < bot.total ? (
                        <button
                          type="button"
                          onClick={() => void resumeBot(bot.name)}
                          disabled={busy}
                          className="rounded-full border border-up/40 bg-up/5 px-4 py-2 text-[12px] text-up transition hover:border-up/70 hover:bg-up/10 disabled:opacity-50"
                        >
                          {t("Reanudar")}
                        </button>
                      ) : null}
                      <Link
                        href="/operar"
                        className="rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
                      >
                        {t("Ver despliegues")}
                      </Link>
                      <button
                        type="button"
                        onClick={() => void deleteBot(bot.name)}
                        disabled={busy}
                        title={t("Eliminar piloto")}
                        aria-label={t("Eliminar piloto")}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-down/40 bg-surface text-[16px] leading-none text-down transition hover:bg-down hover:text-paper disabled:opacity-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-1">
        <h2 className="font-display text-[26px] leading-none text-ink">
          {t("Crear un piloto")}
        </h2>
        <p className="text-[12px] leading-relaxed text-muted">
          {t(
            "Elige la estrategia, el riesgo y los mercados. Puedes tener varios pilotos a la vez; cada uno agrupa sus despliegues.",
          )}
        </p>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("1 · estrategia")}
          </h2>
          {strategies.length === 0 ? (
            <div className="mt-3">
              <p className="text-[12px] leading-relaxed text-muted">
                {t(
                  "Todavía no hay estrategias guardadas. Crea una en el laboratorio y vuelve aquí.",
                )}
              </p>
              <Link
                href="/lab"
                className="mt-3 inline-block rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Ir al laboratorio")}
              </Link>
            </div>
          ) : (
            <div className="mt-3">
              <select
                value={versionId}
                onChange={(event) => setVersionId(event.target.value)}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              >
                {strategies.map((item) => (
                  <option key={item.versionId} value={item.versionId}>
                    {item.name} · {displaySymbol(item.symbol)} · {item.timeframe}
                  </option>
                ))}
              </select>
              {strategy && (
                <p className="mt-3 text-[12px] leading-[1.7] text-muted">
                  {t(strategy.description)}
                </p>
              )}
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">
                {t("temporalidad")} {strategy?.timeframe ?? "—"} {t("· se aplica a todos los mercados marcados")}
              </p>
            </div>
          )}
        </section>

        <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("2 · riesgo")}
            <FieldHelp
              text={HELP.bot.risk}
              label={t("Cómo se reparte el riesgo entre mercados")}
            />
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                {t("riesgo total (%)")}
                <FieldHelp
                  text={HELP.bot.totalRisk}
                  label={t("Qué es el riesgo total del piloto")}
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
                {t("pérdida diaria (%)")}
                <FieldHelp
                  text={HELP.bot.dailyLoss}
                  label={t("Qué es el freno diario del piloto")}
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
              ? t("Marca al menos un mercado.")
              : `${chosen.length} ${chosen.length === 1 ? t("mercado") : t("mercados")} · ${formatNumber(
                  perSymbol,
                  2,
                )}% ${t("de riesgo en cada uno")}`}
          </p>
        </section>
      </div>

      <section className="card-shadow-sm mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("3 · mercados")}
            <FieldHelp
              text={HELP.bot.markets}
              label={t("Qué mercados puede vigilar el piloto")}
            />
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelected(available.map((market) => market.data))}
              className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-accent/40 hover:text-ink"
            >
              {t("Todos")}
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-accent/40 hover:text-ink"
            >
              {t("Ninguno")}
            </button>
          </div>
        </div>

        {markets.length === 0 ? (
          <p className="mt-3 rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
            {t(
              "No se pudieron leer los mercados del bróker. Comprueba que el puente de MetaTrader 5 está en marcha.",
            )}
          </p>
        ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {grouped.map(([group, items]) => (
            <div key={group}>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t(group)}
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
                      <span className="truncate">{t(market.label)}</span>
                      <span className="shrink-0 font-mono text-[9px] text-muted/60">
                        {market.available ? market.broker : t("no disponible")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={activate}
          disabled={!canRun || busy}
          className="rounded-full bg-accent px-6 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy
            ? t("Trabajando…")
            : chosen.length > 0
              ? `${t("Activar piloto en demo")} · ${chosen.length} ${
                  chosen.length === 1 ? t("mercado") : t("mercados")
                }`
              : t("Activar piloto en demo")}
        </button>
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted/70">
          {account.ok && account.demo
            ? `${account.login} · ${account.server} · ${formatNumber(
                account.balance ?? 0,
              )} ${account.currency}`
            : t("sin cuenta demo conectada")}
        </p>
      </div>

      {result && !result.ok && (
        <div className="mt-4 rounded-lg border border-down/40 bg-down/5 px-4 py-3 text-[12px] leading-relaxed text-down">
          {result.error ?? t("No se pudo activar el piloto.")}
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
              {t("Se omitieron:")}{" "}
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
