"use client";

import { useState, type FormEvent } from "react";
import { useT } from "@/components/I18nProvider";
import { AutoRefresh } from "@/components/AutoRefresh";
import {
  ALERT_CRYPTO_SYMBOLS,
  ALERT_FOREX_SYMBOLS,
} from "@/lib/market/alert-symbols";
import {
  BellOffIcon,
  MailIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/icons";

export interface AlertView {
  id: string;
  email: string;
  symbol: string;
  market: string;
  direction: string;
  entry: number | null;
  takeProfit: number | null;
  stopLoss: number | null;
  status: string;
  lastPrice: number | null;
  lastCheckedAt: string | null;
  triggeredAt: string | null;
  triggeredKind: string | null;
  lastError: string;
  createdAt: string;
}

function money(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 8,
  }).format(value);
}

/** Distancia porcentual del precio actual al nivel, en valor absoluto. */
function levelDistance(price: number | null, level: number | null): string | null {
  if (price === null || level === null) return null;
  if (!Number.isFinite(price) || !Number.isFinite(level) || price <= 0) {
    return null;
  }
  const pct = Math.abs(((level - price) / price) * 100);
  return `${new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 2,
  }).format(pct)} %`;
}

function when(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function statusTone(status: string): string {
  if (status === "triggered") return "border-amber-500/40 bg-amber-500/10 text-amber-700";
  if (status === "paused") return "border-line bg-surface-2 text-muted";
  return "border-up/40 bg-up/10 text-up";
}

export function PriceAlertsPanel({
  initialAlerts,
  accountEmail,
}: {
  initialAlerts: AlertView[];
  accountEmail: string;
}) {
  const t = useT();
  const [alerts, setAlerts] = useState<AlertView[]>(initialAlerts);
  const [email, setEmail] = useState(accountEmail);
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [entry, setEntry] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  async function refresh() {
    const response = await fetch("/api/alerts", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { alerts?: AlertView[] };
    if (data.alerts) setAlerts(data.alerts);
  }

  async function createAlert(event: FormEvent) {
    event.preventDefault();
    setBusy("create");
    setMessage(null);
    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          symbol,
          direction,
          entry: entry || null,
          takeProfit: takeProfit || null,
          stopLoss: stopLoss || null,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        alert?: AlertView;
        error?: string;
      };
      if (!response.ok || !data.ok || !data.alert) {
        setMessage({
          kind: "error",
          text: data.error ?? t("No se pudo crear la alerta."),
        });
        return;
      }
      setAlerts((current) => [data.alert!, ...current]);
      setEntry("");
      setTakeProfit("");
      setStopLoss("");
      setMessage({ kind: "ok", text: t("Alerta creada.") });
    } catch {
      setMessage({ kind: "error", text: t("No se pudo crear la alerta.") });
    } finally {
      setBusy("");
    }
  }

  async function checkAll() {
    setBusy("all");
    setMessage(null);
    try {
      const response = await fetch("/api/alerts/check", { method: "POST" });
      const data = (await response.json()) as {
        ok?: boolean;
        triggered?: number;
        results?: Array<{
          symbol: string;
          hit: string | null;
          emailSent: boolean;
        }>;
        error?: string;
      };
      await refresh();
      if (!response.ok || !data.ok) {
        setMessage({
          kind: "error",
          text: data.error ?? t("No se pudo enviar el correo."),
        });
        return;
      }
      const triggered = (data.results ?? []).find((result) => result.hit);
      if (triggered?.hit === "tp") {
        setMessage({
          kind: "ok",
          text: `${triggered.symbol}: ${t("Tocó tu take profit.")}`,
        });
      } else if (triggered?.hit === "sl") {
        setMessage({
          kind: "ok",
          text: `${triggered.symbol}: ${t("Tocó tu stop loss.")}`,
        });
      } else {
        setMessage({
          kind: "ok",
          text: `${t("Comprobación completada.")} ${t("sin cambios")}.`,
        });
      }
    } catch {
      setMessage({ kind: "error", text: t("No se pudo enviar el correo.") });
    } finally {
      setBusy("");
    }
  }

  async function checkOne(alert: AlertView) {
    setBusy(alert.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/alerts/${alert.id}/check`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        result?: { hit: string | null; emailSent: boolean; error?: string };
        error?: string;
      };
      await refresh();
      if (!response.ok || !data.ok) {
        setMessage({
          kind: "error",
          text: data.error ?? t("No se pudo enviar el correo."),
        });
        return;
      }
      if (data.result?.hit === "tp") {
        setMessage({
          kind: "ok",
          text: `${alert.symbol}: ${t("Tocó tu take profit.")}`,
        });
      } else if (data.result?.hit === "sl") {
        setMessage({
          kind: "ok",
          text: `${alert.symbol}: ${t("Tocó tu stop loss.")}`,
        });
      } else if (data.result?.error) {
        setMessage({ kind: "error", text: data.result.error });
      } else {
        setMessage({
          kind: "ok",
          text: `${alert.symbol}: ${t("sin cambios")}.`,
        });
      }
    } catch {
      setMessage({ kind: "error", text: t("No se pudo enviar el correo.") });
    } finally {
      setBusy("");
    }
  }

  async function toggle(alert: AlertView) {
    setBusy(alert.id);
    try {
      const response = await fetch(`/api/alerts/${alert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: alert.status === "paused" ? "active" : "paused",
        }),
      });
      if (response.ok) await refresh();
    } finally {
      setBusy("");
    }
  }

  async function remove(alert: AlertView) {
    if (!window.confirm(t("¿Eliminar esta alerta?"))) return;
    setBusy(alert.id);
    try {
      const response = await fetch(`/api/alerts/${alert.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setAlerts((current) => current.filter((item) => item.id !== alert.id));
      }
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form
        onSubmit={createAlert}
        className="card-shadow-sm h-fit rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-20"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
            <PlusIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[21px] leading-tight text-ink">
              {t("Nueva alerta")}
            </h2>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
              {t("Alertas de precio")}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          {t(
            "Máx. 20 alertas por cuenta. El correo se usa solo para estos avisos.",
          )}
        </p>

        <label className="mt-4 block text-[11px] text-muted">
          {t("Correo de aviso")}
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/50"
          />
        </label>

        <label className="mt-3 block text-[11px] text-muted">
          {t("Símbolo")}
          <input
            required
            list="alert-symbol-suggestions"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value.toUpperCase())}
            placeholder="BTCUSDT / EURUSD / XAUUSD"
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[13px] text-ink outline-none focus:border-accent/50"
          />
          <datalist id="alert-symbol-suggestions">
            {ALERT_CRYPTO_SYMBOLS.map((item) => (
              <option key={item} value={item} />
            ))}
            {ALERT_FOREX_SYMBOLS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </label>

        <label className="mt-3 block text-[11px] text-muted">
          {t("dirección")}
          <select
            value={direction}
            onChange={(event) =>
              setDirection(event.target.value === "short" ? "short" : "long")
            }
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/50"
          >
            <option value="long">{t("largo")}</option>
            <option value="short">{t("corto")}</option>
          </select>
        </label>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <label className="block text-[11px] text-muted">
            {t("Entrada")}
            <input
              type="number"
              step="any"
              min="0"
              value={entry}
              onChange={(event) => setEntry(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-paper px-2 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="block text-[11px] text-muted">
            TP
            <input
              type="number"
              step="any"
              min="0"
              value={takeProfit}
              onChange={(event) => setTakeProfit(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-paper px-2 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="block text-[11px] text-muted">
            SL
            <input
              type="number"
              step="any"
              min="0"
              value={stopLoss}
              onChange={(event) => setStopLoss(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-paper px-2 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/50"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy === "create"}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          {busy === "create" ? t("Guardando.") : t("Crear alerta")}
        </button>
        {message && (
          <p
            className={`mt-3 text-[11.5px] leading-relaxed ${
              message.kind === "ok" ? "text-up" : "text-down"
            }`}
          >
            {message.text}
          </p>
        )}
      </form>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] leading-tight text-ink">
              {t("Tus alertas")}
            </h2>
            <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
              {alerts.filter((alert) => alert.status === "active").length}{" "}
              {t("activas")} ·{" "}
              {alerts.filter((alert) => alert.status === "triggered").length}{" "}
              {t("disparadas")} · {alerts.length} {t("en total")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AutoRefresh title={t("Las alertas se refrescan solas cada 30 segundos")} />
            <button
              type="button"
              onClick={checkAll}
              disabled={busy === "all" || alerts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              {busy === "all" ? t("Comprobando.") : t("Comprobar todas")}
            </button>
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-2 text-muted/70">
              <BellOffIcon className="h-5 w-5" />
            </span>
            <p className="max-w-sm text-[12px] leading-relaxed text-muted">
              {t(
                "Sin alertas todavía. Crea una para vigilar tu take profit o stop loss.",
              )}
            </p>
            <p className="max-w-md text-[11px] leading-relaxed text-muted/70">
              {t(
                "Rellena el formulario de la izquierda: símbolo, dirección y al menos TP o SL. Cada minuto se comprueba el precio y recibes un correo cuando se toca.",
              )}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {alerts.map((alert) => (
              <article
                key={alert.id}
                className="card-shadow-sm relative overflow-hidden rounded-2xl border border-line bg-surface p-4 pl-5"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1 ${
                    alert.status === "triggered"
                      ? "bg-amber-500/70"
                      : alert.status === "paused"
                        ? "bg-line"
                        : "bg-up/60"
                  }`}
                />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-line bg-paper px-2 py-1 font-mono text-[13px] font-medium text-ink">
                        {alert.symbol}
                      </span>
                      <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                        {alert.market}
                      </span>
                      <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                        {alert.direction === "short" ? t("corto") : t("largo")}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] ${statusTone(
                          alert.status,
                        )}`}
                      >
                        <span className="h-1 w-1 rounded-full bg-current" />
                        {alert.status === "triggered"
                          ? t("Disparada")
                          : alert.status === "paused"
                            ? t("Pausada")
                            : t("Activa")}
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
                      <MailIcon className="h-3.5 w-3.5 text-muted/60" />
                      {alert.email}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => checkOne(alert)}
                      disabled={busy === alert.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-[10.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
                    >
                      <RefreshIcon className="h-3 w-3" />
                      {busy === alert.id ? t("Comprobando.") : t("Comprobar ahora")}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggle(alert)}
                      disabled={busy === alert.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-[10.5px] text-muted transition hover:text-ink disabled:opacity-50"
                    >
                      {alert.status === "paused" ? (
                        <PlayIcon className="h-3 w-3" />
                      ) : (
                        <PauseIcon className="h-3 w-3" />
                      )}
                      {alert.status === "paused" ? t("Reanudar") : t("Pausar")}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(alert)}
                      disabled={busy === alert.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-[10.5px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                    >
                      <TrashIcon className="h-3 w-3" />
                      {t("Eliminar")}
                    </button>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-line/60 bg-paper/40 px-3 py-2.5 font-mono text-[11px] sm:grid-cols-4">
                  <div>
                    <dt className="text-muted/60">TP</dt>
                    <dd className="text-ink/85">{money(alert.takeProfit)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted/60">SL</dt>
                    <dd className="text-ink/85">{money(alert.stopLoss)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted/60">{t("Precio actual")}</dt>
                    <dd className="text-ink/85">{money(alert.lastPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted/60">{t("Última comprobación")}</dt>
                    <dd className="text-ink/85">{when(alert.lastCheckedAt)}</dd>
                  </div>
                </dl>

                {(alert.takeProfit !== null || alert.stopLoss !== null) &&
                  alert.lastPrice !== null && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
                      {alert.takeProfit !== null && (
                        <span className="rounded-md border border-up/25 bg-up/[0.06] px-1.5 py-0.5 text-up">
                          TP {money(alert.takeProfit)}
                          {levelDistance(alert.lastPrice, alert.takeProfit)
                            ? ` · ${levelDistance(alert.lastPrice, alert.takeProfit)}`
                            : ""}
                        </span>
                      )}
                      {alert.stopLoss !== null && (
                        <span className="rounded-md border border-down/25 bg-down/[0.06] px-1.5 py-0.5 text-down">
                          SL {money(alert.stopLoss)}
                          {levelDistance(alert.lastPrice, alert.stopLoss)
                            ? ` · ${levelDistance(alert.lastPrice, alert.stopLoss)}`
                            : ""}
                        </span>
                      )}
                      <span className="text-muted/60">
                        {t("distancia al precio actual")}
                      </span>
                    </div>
                  )}

                {alert.status === "triggered" && alert.triggeredKind && (
                  <p className="mt-2 text-[11px] text-amber-700">
                    {alert.triggeredKind === "tp"
                      ? t("Tocó tu take profit.")
                      : t("Tocó tu stop loss.")}{" "}
                    · {when(alert.triggeredAt)}
                  </p>
                )}
                {alert.lastError && (
                  <p className="mt-2 text-[11px] text-down">{alert.lastError}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
