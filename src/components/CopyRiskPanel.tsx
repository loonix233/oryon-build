"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import type { CopyRiskSummary } from "@/lib/copy/risk";

function pct(value: number | null, digits = 1): string {
  return value === null || !Number.isFinite(value)
    ? "—"
    : `${value.toFixed(digits)}%`;
}

function corr(value: number | null): string {
  return value === null || !Number.isFinite(value)
    ? "—"
    : value.toFixed(2);
}

export function CopyRiskPanel({ initial }: { initial: CopyRiskSummary }) {
  const t = useT();
  const [risk, setRisk] = useState(initial);
  const [maxBasketLossPct, setMaxBasketLossPct] = useState(
    initial.settings.maxBasketLossPct,
  );
  const [windowDays, setWindowDays] = useState(initial.settings.windowDays);
  const [maxCorrelation, setMaxCorrelation] = useState(
    initial.settings.maxCorrelation,
  );
  const [busy, setBusy] = useState<"check" | "save" | "resume" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(action: "check" | "save" | "resume") {
    setBusy(action);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/copy/risk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "check" || action === "resume"
            ? { action }
            : {
                maxBasketLossPct,
                windowDays,
                maxCorrelation,
                autoPause: risk.settings.autoPause,
                enabled: risk.settings.enabled,
              },
        ),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; risk?: CopyRiskSummary; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.risk) {
        setError(payload?.error ?? t("No se pudo actualizar el riesgo."));
        return;
      }
      if (action === "check" && payload.risk.paused && !risk.paused) {
        void window.oryonDesktop?.notify({
          title: t("Cesta de copy pausada"),
          body:
            payload.risk.reason ||
            t("La cesta superó el límite de pérdida configurado."),
        });
      }
      setRisk(payload.risk);
      setMessage(
        action === "check"
          ? t("Cesta revisada.")
          : action === "resume"
            ? t("Cesta reanudada en modo seguimiento.")
            : t("Umbrales guardados."),
      );
    } catch {
      setError(t("Fallo de red."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {t("riesgo agregado")}
          </p>
          <h2 className="mt-2 font-display text-[26px] leading-tight text-ink">
            {t("¿Cinco señales o una sola apuesta?")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
            {t(risk.note)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void call("check")}
          disabled={busy !== null}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          {busy === "check" ? t("Revisando…") : t("Revisar cesta")}
        </button>
      </div>

      {risk.paused && (
        <div className="mt-4 rounded-lg border border-down/30 bg-down/5 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-down">
            {t("cesta pausada")}
            {risk.pausedUntil ? ` · ${t("hasta")} ${risk.pausedUntil.slice(0, 10)}` : ""}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            {t(risk.reason || "La cesta superó el límite configurado.")}
          </p>
          <button
            type="button"
            onClick={() => void call("resume")}
            disabled={busy !== null}
            className="mt-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition hover:text-accent disabled:opacity-50"
          >
            {busy === "resume" ? t("Reanudando…") : t("Reanudar en seguimiento")}
          </button>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label={t("correlación media")}
          value={corr(risk.correlationAverage)}
          hint={`${risk.correlationPairs} ${t("pares")}`}
        />
        <Metric
          label={t("correlación máxima")}
          value={corr(risk.correlationMax)}
          hint={
            risk.worstPair
              ? `${risk.worstPair.a.slice(0, 6)}… / ${risk.worstPair.b.slice(0, 6)}…`
              : t("sin pares")
          }
          tone={
            risk.correlationMax !== null &&
            risk.correlationMax >= risk.settings.maxCorrelation
              ? "down"
              : undefined
          }
        />
        <Metric
          label={t("exposición estimada")}
          value={pct(risk.exposurePct, 0)}
          hint={`${risk.follows} ${t("señales")} · ${risk.copied} ${t("copiadas")}`}
        />
        <Metric
          label={t("riesgo de ruina")}
          value={pct(risk.riskOfRuinPct)}
          hint={`${t("umbral")} ${risk.settings.maxBasketLossPct}%`}
          tone={
            risk.riskOfRuinPct !== null && risk.riskOfRuinPct >= 20
              ? "down"
              : undefined
          }
        />
        <Metric
          label={t("pérdida actual de la cesta")}
          value={pct(risk.basketLossPct)}
          hint={`${t("máx.")} ${pct(risk.maxBasketDrawdownPct)}`}
          tone={
            risk.basketLossPct !== null &&
            risk.basketLossPct >= risk.settings.maxBasketLossPct
              ? "down"
              : undefined
          }
        />
      </div>

      <div className="mt-4 grid gap-3 rounded-lg border border-line/70 bg-surface-2/40 p-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            {t("pausa si pierde %")}
          </span>
          <input
            type="number"
            min={0.5}
            max={100}
            step={0.5}
            value={maxBasketLossPct}
            onChange={(event) =>
              setMaxBasketLossPct(Number(event.target.value) || 0.5)
            }
            className="field font-mono"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            {t("ventana (días)")}
          </span>
          <input
            type="number"
            min={7}
            max={365}
            step={1}
            value={windowDays}
            onChange={(event) =>
              setWindowDays(Math.max(7, Number(event.target.value) || 30))
            }
            className="field font-mono"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
            {t("correlación máx.")}
          </span>
          <input
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={maxCorrelation}
            onChange={(event) =>
              setMaxCorrelation(Number(event.target.value) || 0)
            }
            className="field font-mono"
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => void call("save")}
            disabled={busy !== null}
            className="w-full rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
          >
            {busy === "save" ? t("Guardando…") : t("Guardar umbrales")}
          </button>
        </div>
      </div>

      {risk.signals.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {risk.signals.slice(0, 12).map((signal) => (
            <span
              key={signal.id}
              className={`rounded-full border px-2.5 py-1 font-mono text-[9.5px] ${
                signal.status === "paused"
                  ? "border-line text-muted/60"
                  : "border-line bg-surface-2 text-muted"
              }`}
            >
              {signal.name} · {signal.score.toFixed(0)}
              {signal.status === "paused" ? ` · ${t("pausada")}` : ""}
            </span>
          ))}
        </div>
      )}

      {message && <p className="mt-3 text-[11px] text-up">{message}</p>}
      {error && <p className="mt-3 text-[11px] text-down">{error}</p>}
    </section>
  );
}

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "down";
}) {
  return (
    <div className="rounded-lg border border-line/70 bg-surface-2/40 p-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[18px] ${
          tone === "down" ? "text-down" : "text-ink/85"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[9.5px] text-muted/60">{hint}</p>}
    </div>
  );
}
