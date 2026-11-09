"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface MonitorStrategyOption {
  id: string;
  name: string;
  versions: Array<{ id: string; version: number }>;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

export function MonitorForm({
  strategies,
  defaultStrategyId,
}: {
  strategies: MonitorStrategyOption[];
  defaultStrategyId?: string;
}) {
  const t = useT();
  const router = useRouter();
  const initial = strategies.find((item) => item.id === defaultStrategyId) ??
    strategies[0] ??
    null;
  const [strategyId, setStrategyId] = useState(initial?.id ?? "");
  const [versionId, setVersionId] = useState(initial?.versions[0]?.id ?? "");
  const [frequency, setFrequency] = useState<"daily" | "weekly">("daily");
  const [hourUtc, setHourUtc] = useState(7);
  const [weekday, setWeekday] = useState(1);
  const [dataSource, setDataSource] = useState<"real" | "synthetic">("real");
  const [bars, setBars] = useState(1_500);
  const [alertOnRegimeChange, setAlertOnRegimeChange] = useState(true);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(0);
  const [minNetProfitPct, setMinNetProfitPct] = useState("");
  const [minWinRatePct, setMinWinRatePct] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const selected = strategies.find((item) => item.id === strategyId) ?? null;

  function changeStrategy(nextId: string) {
    setStrategyId(nextId);
    const next = strategies.find((item) => item.id === nextId);
    setVersionId(next?.versions[0]?.id ?? "");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategyId,
          versionId,
          frequency,
          hourUtc,
          weekday,
          dataSource,
          bars,
          alertOnRegimeChange,
          maxDrawdownPct,
          minNetProfitPct:
            minNetProfitPct.trim() === "" ? null : Number(minNetProfitPct),
          minWinRatePct:
            minWinRatePct.trim() === "" ? null : Number(minWinRatePct),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo crear el monitor."),
        });
        return;
      }
      setFeedback({
        kind: "ok",
        text: t("Monitor creado. Se ejecutará en la próxima franja."),
      });
      router.refresh();
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al crear el monitor."),
      });
    } finally {
      setBusy(false);
    }
  }

  if (strategies.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-surface px-5 py-6 text-[12px] leading-relaxed text-muted">
        {t(
          "Guarda una estrategia en la biblioteca para poder vigilarla cada día.",
        )}
      </p>
    );
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="card-shadow-sm rounded-xl border border-line bg-surface p-5"
    >
      <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
        {t("nuevo monitor")}
      </p>
      <h2 className="mt-2 font-display text-[26px] leading-tight text-ink">
        {t("Vigila una estrategia sin revisarla a mano")}
      </h2>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        {t(
          "Cada ejecución compara el régimen de mercado y las métricas con la anterior. Si cambia algo relevante, te avisa por tus canales.",
        )}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("estrategia")}
          </span>
          <select
            value={strategyId}
            onChange={(event) => changeStrategy(event.target.value)}
            className="field"
          >
            {strategies.map((strategy) => (
              <option key={strategy.id} value={strategy.id}>
                {t(strategy.name)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("versión")}
          </span>
          <select
            value={versionId}
            onChange={(event) => setVersionId(event.target.value)}
            className="field"
          >
            {(selected?.versions ?? []).map((version) => (
              <option key={version.id} value={version.id}>
                v{version.version}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("frecuencia")}
          </span>
          <select
            value={frequency}
            onChange={(event) =>
              setFrequency(event.target.value === "weekly" ? "weekly" : "daily")
            }
            className="field"
          >
            <option value="daily">{t("Cada día")}</option>
            <option value="weekly">{t("Cada semana")}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("hora UTC")}
          </span>
          <input
            type="number"
            min={0}
            max={23}
            value={hourUtc}
            onChange={(event) =>
              setHourUtc(
                Math.min(23, Math.max(0, Number(event.target.value) || 0)),
              )
            }
            className="field font-mono"
          />
        </label>

        {frequency === "weekly" && (
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("día")}
            </span>
            <select
              value={weekday}
              onChange={(event) => setWeekday(Number(event.target.value))}
              className="field"
            >
              <option value={1}>{t("Lunes")}</option>
              <option value={2}>{t("Martes")}</option>
              <option value={3}>{t("Miércoles")}</option>
              <option value={4}>{t("Jueves")}</option>
              <option value={5}>{t("Viernes")}</option>
              <option value={6}>{t("Sábado")}</option>
              <option value={7}>{t("Domingo")}</option>
            </select>
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("datos")}
          </span>
          <select
            value={dataSource}
            onChange={(event) =>
              setDataSource(
                event.target.value === "synthetic" ? "synthetic" : "real",
              )
            }
            className="field"
          >
            <option value="real">{t("Reales")}</option>
            <option value="synthetic">{t("Sintéticos")}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("velas")}
          </span>
          <select
            value={bars}
            onChange={(event) => setBars(Number(event.target.value))}
            className="field"
          >
            <option value={500}>500</option>
            <option value={1500}>1.500</option>
            <option value={3000}>3.000</option>
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-lg border border-line/70 bg-surface-2/40 p-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
          {t("avisos")}
        </p>
        <label className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <input
            type="checkbox"
            checked={alertOnRegimeChange}
            onChange={(event) => setAlertOnRegimeChange(event.target.checked)}
            className="mt-0.5"
          />
          {t("Avisar cuando cambie el régimen de mercado")}
        </label>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] text-muted/70">
              {t("Drawdown máx. % (0 = off)")}
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={maxDrawdownPct}
              onChange={(event) =>
                setMaxDrawdownPct(Math.max(0, Number(event.target.value) || 0))
              }
              className="field font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] text-muted/70">
              {t("Retorno mín. %")}
            </span>
            <input
              type="number"
              step={0.1}
              value={minNetProfitPct}
              onChange={(event) => setMinNetProfitPct(event.target.value)}
              placeholder={t("sin umbral")}
              className="field font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] text-muted/70">
              {t("Acierto mín. %")}
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={minWinRatePct}
              onChange={(event) => setMinWinRatePct(event.target.value)}
              placeholder={t("sin umbral")}
              className="field font-mono"
            />
          </label>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !strategyId || !versionId}
          className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy ? t("Creando…") : t("Crear monitor")}
        </button>
        <span className="text-[10px] text-muted/70">
          {t("El cron diario ejecuta los monitores vencidos.")}
        </span>
      </div>

      {feedback && (
        <p
          className={`mt-3 text-[11.5px] leading-relaxed ${
            feedback.kind === "ok" ? "text-up" : "text-down"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </form>
  );
}
