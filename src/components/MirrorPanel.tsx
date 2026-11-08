"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

export interface MirrorLinkView {
  enabled: boolean;
  allowReal: boolean;
  riskPct: number;
  maxPositions: number;
  maxDailyLossPct: number;
  lastTickAt: string | null;
  lastError: string;
}

export interface MirrorSourceView {
  ok: boolean;
  login?: number | null;
  server?: string;
  equity?: number;
  currency?: string;
  positions?: number;
  error?: string;
}

export interface MirrorOrderView {
  id: string;
  sourceTicket: string;
  symbol: string;
  side: string;
  volume: number;
  destTicket: string;
  status: string;
  error: string;
  openedAt: string;
}

const FIELD =
  "w-full rounded-lg border border-line bg-paper/60 px-3 py-2 text-[12.5px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface";

function formatWhen(value: string | null): string {
  if (!value) return "nunca";
  return new Date(value).toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MirrorPanel({
  link,
  source,
  orders,
}: {
  link: MirrorLinkView | null;
  source: MirrorSourceView;
  orders: MirrorOrderView[];
}) {
  const t = useT();
  const router = useRouter();
  const [riskPct, setRiskPct] = useState(link?.riskPct ?? 1);
  const [maxPositions, setMaxPositions] = useState(link?.maxPositions ?? 3);
  const [maxDailyLossPct, setMaxDailyLossPct] = useState(
    link?.maxDailyLossPct ?? 3,
  );
  const [allowReal, setAllowReal] = useState(link?.allowReal ?? false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enabled = link?.enabled ?? false;

  async function save(enable?: boolean) {
    setBusy(enable === undefined ? "save" : enable ? "start" : "stop");
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/copy/mirror", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          riskPct,
          maxPositions,
          maxDailyLossPct,
          allowReal,
          ...(enable === undefined ? {} : { enabled: enable }),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "No se pudo guardar la configuración.");
      }

      setMessage(
        enable === undefined
          ? "Configuración guardada."
          : enable
            ? "Espejo activo: revisa las posiciones copiadas."
            : "Espejo detenido. No se enviarán más órdenes.",
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado.");
    } finally {
      setBusy(null);
    }
  }

  async function tick() {
    setBusy("tick");
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/copy/mirror/tick", { method: "POST" });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            opened?: number;
            closed?: number;
            skipped?: number;
            skippedReasons?: string[];
          }
        | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "El espejo devolvió un error.");
      }

      setMessage(
        `${data.opened ?? 0} abiertas · ${data.closed ?? 0} cerradas · ${
          data.skipped ?? 0
        } omitidas${
          data.skippedReasons?.length
            ? ` (${data.skippedReasons.join(", ")})`
            : ""
        }`,
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado.");
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-10 border-t border-line pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Espejo real")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
            {t("Lee las posiciones de una cuenta origen con contraseña de inversor y las replica en tu terminal con un lote proporcional a tu equity. La contraseña no se guarda en Oryon: vive en")} <code>{t(".env.source")}</code>.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${
            enabled
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {enabled ? "copiando" : "detenido"}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted/70">
              {t("cuenta origen")}
            </p>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                source.ok ? "bg-up" : "bg-down"
              }`}
            />
          </div>

          {source.ok ? (
            <>
              <p className="mt-2 font-display text-[24px] leading-none text-ink">
                {source.login ?? "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                {source.server} · {source.positions ?? 0} {t("posiciones ·")}{" "}
                {source.equity?.toLocaleString("es-ES", {
                  maximumFractionDigits: 2,
                })}{" "}
                {source.currency}
              </p>
            </>
          ) : (
            <div className="mt-2">
              <p className="text-[11.5px] leading-relaxed text-down">
                {source.error ?? t("Puente de origen sin conexión.")}
              </p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-paper/70 px-3 py-2 font-mono text-[10px] leading-relaxed text-ink/80">
{`# .env.source (datos reales de la cuenta origen)
ORYON_SOURCE_LOGIN=<cuenta_origen>
ORYON_SOURCE_PASSWORD=<contraseña_de_inversor>
ORYON_SOURCE_SERVER=<servidor_exacto>`}
              </pre>
              <p className="mt-2 text-[10px] text-muted/70">
                {t("Después:")} <code>{t("npm run mt5:source")}</code>
              </p>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line/60 pt-3">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted/70">
                {t("riesgo por operación (%)")}
                <FieldHelp
                  text={HELP.mirror.risk}
                  label={t("Qué es el riesgo por operación del espejo")}
                />
              </span>
              <input
                type="number"
                min="0.1"
                max="10"
                step="0.1"
                value={riskPct}
                onChange={(event) => setRiskPct(Number(event.target.value))}
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted/70">
                {t("máximo de posiciones")}
                <FieldHelp
                  text={HELP.mirror.maxPositions}
                  label={t("Qué es el máximo de posiciones")}
                />
              </span>
              <input
                type="number"
                min="1"
                max="10"
                step="1"
                value={maxPositions}
                onChange={(event) => setMaxPositions(Number(event.target.value))}
                className={FIELD}
              />
            </label>
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted/70">
                {t("pérdida diaria máxima (%)")}
                <FieldHelp
                  text={HELP.mirror.dailyLoss}
                  label={t("Qué es la pérdida diaria máxima")}
                />
              </span>
              <input
                type="number"
                min="0.5"
                max="50"
                step="0.5"
                value={maxDailyLossPct}
                onChange={(event) =>
                  setMaxDailyLossPct(Number(event.target.value))
                }
                className={FIELD}
              />
            </label>
          </div>

          <label className="mt-3 flex items-start gap-2 text-[10.5px] leading-relaxed text-muted">
            <input
              type="checkbox"
              checked={allowReal}
              onChange={(event) => setAllowReal(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-[var(--accent)]"
            />
            {t("Permitir cuenta real. Si el destino es real y esto está apagado, el espejo no envía ninguna orden.")}
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => save(enabled ? false : true)}
              disabled={busy !== null}
              className="rounded-full bg-accent px-4 py-2 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
            >
              {busy === "start" || busy === "stop"
                ? t("Guardando…")
                : enabled
                  ? t("Detener espejo")
                  : t("Activar espejo")}
            </button>
            <button
              type="button"
              onClick={() => save()}
              disabled={busy !== null}
              className="rounded-full border border-line px-4 py-2 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-60"
            >
              {busy === "save" ? t("Guardando…") : t("Guardar ajustes")}
            </button>
            <button
              type="button"
              onClick={tick}
              disabled={busy !== null}
              className="rounded-full border border-line px-4 py-2 text-[11.5px] text-muted transition hover:border-accent/40 hover:text-accent disabled:opacity-60"
            >
              {busy === "tick" ? t("Revisando…") : t("Ejecutar ahora")}
            </button>
          </div>

          <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {t("último tick:")} {formatWhen(link?.lastTickAt ?? null)}
          </p>
          {link?.lastError && (
            <p className="mt-2 text-[10.5px] leading-relaxed text-down">
              {link.lastError}
            </p>
          )}
          {message && (
            <p className="mt-2 text-[10.5px] leading-relaxed text-up">
              {message}
            </p>
          )}
          {error && (
            <p className="mt-2 text-[10.5px] leading-relaxed text-down">
              {error}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted/70">
              {t("posiciones replicadas")}
            </p>
            <span className="font-mono text-[9px] text-muted/60">
              {orders.filter((order) => order.status === "open").length} {t("abiertas")}
            </span>
          </div>

          {orders.length === 0 ? (
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              {t("Todavía no hay nada copiado. Cuando el origen abra una posición y el espejo esté activo, aparecerá aquí con su ticket de destino.")}
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {orders.slice(0, 8).map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] ${
                        order.side === "long"
                          ? "bg-up/10 text-up"
                          : "bg-down/10 text-down"
                      }`}
                    >
                      {order.side === "long" ? "largo" : "corto"}
                    </span>
                    <span className="font-mono text-[11px] text-ink">
                      {order.symbol}
                    </span>
                    <span className="font-mono text-[9.5px] text-muted">
                      {order.volume} {t("lotes")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-[0.1em]">
                    <span className="text-muted/70">
                      {t("origen")} {order.sourceTicket}
                    </span>
                    <span
                      className={
                        order.status === "open"
                          ? "text-up"
                          : order.status === "error"
                            ? "text-down"
                            : "text-muted"
                      }
                    >
                      {order.status === "open"
                        ? t("abierta")
                        : order.status === "error"
                          ? "error"
                          : t("cerrada")}
                    </span>
                  </div>
                  {order.error && (
                    <p className="w-full text-[9.5px] text-down">{order.error}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
