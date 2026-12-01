"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";
import { deploymentTiming } from "@/lib/live/schedule";
import type { Strategy } from "@/lib/strategy/schema";

const DAY_KEYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

const SESSIONS: Record<string, string> = {
  asia: "Asia",
  london: "Londres",
  overlap: "Solapamiento",
  newYork: "Nueva York",
  offHours: "Fuera de sesión",
};

function padHour(value: number): string {
  return `${String(value).padStart(2, "0")}:00`;
}

function PencilIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TimingCell({
  label,
  value,
  hint,
  tone,
  onClick,
  disabled,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "up" | "down" | "accent";
  onClick?: () => void;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-label={onClick && !disabled ? t("Editar") : undefined}
      className={`group rounded-xl border p-3 text-left transition ${
        disabled || !onClick
          ? "cursor-default border-line/50 bg-surface/60"
          : "border-line/80 bg-surface shadow-sm hover:-translate-y-0.5 hover:border-accent/45 hover:bg-accent/[0.03] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      }`}
    >
      <span className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
        {label}
        {!disabled && onClick ? (
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-accent/30 bg-accent/5 text-accent transition group-hover:bg-accent/10">
            <PencilIcon className="h-3 w-3" />
          </span>
        ) : null}
      </span>
      <span
        className={`mt-1 block text-[13px] ${
          tone === "up"
            ? "text-up"
            : tone === "down"
              ? "text-down"
              : tone === "accent"
                ? "text-accent"
                : "text-ink"
        }`}
      >
        {value}
      </span>
      <span className="mt-0.5 block font-mono text-[9px] leading-relaxed text-muted/70">
        {hint}
      </span>
    </button>
  );
}

/**
 * En qué mercado opera un despliegue y cuándo evalúa.
 *
 * La hora de la próxima vela se calcula en el navegador, pero solo cambia al
 * pasar el cierre; el motor real comprueba cada 30 s.
 */
export function DeploymentTimingCard({
  symbol,
  timeframe,
  timeFilter,
  status,
  compact = false,
  editable = false,
  onConfigure,
}: {
  symbol: string;
  timeframe: string;
  timeFilter?: Strategy["timeFilter"] | null;
  status?: "stopped" | "running" | "error";
  compact?: boolean;
  editable?: boolean;
  onConfigure?: (focus: "symbol" | "timeframe" | "filter") => void;
}) {
  const t = useT();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const timing = deploymentTiming({
    symbol,
    timeframe,
    strategy: { timeFilter },
    now,
  });
  const running = status === "running";
  const tf = timeframe.toUpperCase();
  const nextTime = new Date(timing.nextCandleAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const marketStatus =
    timing.market === "crypto"
      ? t("24/7")
      : timing.open
        ? t("Mercado abierto")
        : t("Mercado cerrado");

  const sessionNames =
    timing.filter && timing.filter.sessions.length > 0
      ? timing.filter.sessions
          .map((sessionId) => t(SESSIONS[sessionId] ?? sessionId))
          .join(", ")
      : t("Todas");

  const days = timing.filter
    ? (() => {
        const sorted = [...new Set(timing.filter.days)].sort();
        if (sorted.length === 0 || sorted.length === 7) {
          return t("Todos los días");
        }
        if (sorted.join(",") === "1,2,3,4,5") return t("Lunes a viernes");
        return sorted.map((day) => t(DAY_KEYS[day - 1] ?? "Lunes")).join(", ");
      })()
    : "";

  const filterText = timing.filter
    ? `${days} · ${padHour(timing.filter.startHourUtc)}–${padHour(
        timing.filter.endHourUtc,
      )} UTC`
    : t("Sin filtro horario");

  if (compact) {
    return (
      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
        {t(timing.marketLabel)} · {marketStatus} ·{" "}
        {running
          ? `${t("Cada vela de")} ${tf} · ${t("Próxima")} ${nextTime}`
          : t("Detenido")}
      </p>
    );
  }

  const canEdit = editable && Boolean(onConfigure);

  return (
    <section className="rounded-xl border border-line bg-surface-2/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2.5">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("Configuración del despliegue")}
        </p>
        <button
          type="button"
          onClick={() => onConfigure?.("symbol")}
          disabled={!canEdit}
          title={
            canEdit
              ? t("Editar configuración")
              : t("Detén el despliegue para editar")
          }
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
            canEdit
              ? "border border-accent/45 bg-accent/10 text-accent hover:bg-accent/15"
              : "cursor-not-allowed border border-line bg-surface-2 text-muted/70"
          }`}
        >
          <PencilIcon className="h-3.5 w-3.5" />
          {canEdit
            ? t("Editar configuración")
            : t("Detén el despliegue para editar")}
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <TimingCell
          label={t("Mercado")}
          value={t(timing.marketLabel)}
          hint={`${symbol} · ${t("Datos")}: ${timing.dataSymbol}`}
          onClick={() => onConfigure?.("symbol")}
          disabled={!canEdit}
        />
        <TimingCell
          label={t("Sesión")}
          value={sessionNames}
          hint={`${marketStatus} · ${
            timing.market === "crypto"
              ? t("Cotiza todos los días")
              : t("Viernes 21:00 → domingo 22:00 UTC")
          }`}
          tone={
            timing.market === "crypto"
              ? "accent"
              : timing.open
                ? "up"
                : "down"
          }
          onClick={() => onConfigure?.("filter")}
          disabled={!canEdit}
        />
        <TimingCell
          label={t("Evaluación")}
          value={running ? `${t("Cada vela de")} ${tf}` : t("Detenido")}
          hint={
            running
              ? `${t("Próxima")} ${nextTime} (${t("hora local")})`
              : t("No evalúa hasta que lo inicies.")
          }
          onClick={() => onConfigure?.("timeframe")}
          disabled={!canEdit}
        />
        <TimingCell
          label={t("Filtro horario")}
          value={filterText}
          hint={
            timing.filter
              ? t("Horas en UTC.")
              : t("Puede abrir cualquier día y hora.")
          }
          onClick={() => onConfigure?.("filter")}
          disabled={!canEdit}
        />
      </div>
      {canEdit ? (
        <p className="px-2 pt-1 font-mono text-[9px] text-muted/50">
          {t("Pulsa una tarjeta para cambiarla.")}
        </p>
      ) : status === "running" ? (
        <p className="px-2 pt-1 font-mono text-[9px] text-muted/50">
          {t("Detén el despliegue para cambiar la configuración.")}
        </p>
      ) : null}
    </section>
  );
}
