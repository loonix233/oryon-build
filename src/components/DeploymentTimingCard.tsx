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
}: {
  symbol: string;
  timeframe: string;
  timeFilter?: Strategy["timeFilter"] | null;
  status?: "stopped" | "running" | "error";
  compact?: boolean;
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

  const session =
    timing.market === "crypto"
      ? t("24/7")
      : timing.open
        ? t("Mercado abierto")
        : t("Mercado cerrado");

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
    ? [
        days,
        `${padHour(timing.filter.startHourUtc)}–${padHour(
          timing.filter.endHourUtc,
        )} UTC`,
        timing.filter.sessions
          .map((sessionId) => t(SESSIONS[sessionId] ?? sessionId))
          .join(", "),
      ]
        .filter(Boolean)
        .join(" · ")
    : t("Sin filtro horario");

  if (compact) {
    return (
      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
        {t(timing.marketLabel)} · {session} ·{" "}
        {running
          ? `${t("Cada vela de")} ${tf} · ${t("Próxima")} ${nextTime}`
          : t("Detenido")}
      </p>
    );
  }

  return (
    <section className="grid gap-3 rounded-xl border border-line bg-surface-2/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
          {t("Mercado")}
        </p>
        <p className="mt-1 text-[13px] text-ink">{t(timing.marketLabel)}</p>
        <p className="mt-0.5 font-mono text-[9px] text-muted/70">
          {symbol} · {t("Datos")}: {timing.dataSymbol}
        </p>
      </div>

      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
          {t("Sesión")}
        </p>
        <p
          className={`mt-1 text-[13px] ${
            timing.market === "crypto"
              ? "text-accent"
              : timing.open
                ? "text-up"
                : "text-down"
          }`}
        >
          {session}
        </p>
        <p className="mt-0.5 font-mono text-[9px] leading-relaxed text-muted/70">
          {timing.market === "crypto"
            ? t("Cotiza todos los días")
            : t("Viernes 21:00 → domingo 22:00 UTC")}
        </p>
      </div>

      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
          {t("Evaluación")}
        </p>
        <p className="mt-1 text-[13px] text-ink">
          {running ? `${t("Cada vela de")} ${tf}` : t("Detenido")}
        </p>
        <p className="mt-0.5 font-mono text-[9px] leading-relaxed text-muted/70">
          {running
            ? `${t("Próxima")} ${nextTime} (${t("hora local")})`
            : t("No evalúa hasta que lo inicies.")}
        </p>
      </div>

      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
          {t("Filtro horario")}
        </p>
        <p className="mt-1 text-[13px] text-ink">{filterText}</p>
        <p className="mt-0.5 font-mono text-[9px] leading-relaxed text-muted/70">
          {timing.filter
            ? t("Horas en UTC.")
            : t("Puede abrir cualquier día y hora.")}
        </p>
      </div>
    </section>
  );
}
