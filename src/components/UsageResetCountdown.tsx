"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Cuenta atrás hasta el reinicio de las cuotas.
 *
 * El instante de reinicio y la hora de referencia vienen del servidor (reloj
 * fiable, 00:00 de Madrid). El navegador solo resta con `performance.now()`,
 * que es monótono: cambiar la hora del PC no adelanta el contador.
 */
function remainingLabel(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1_440);
  const hours = Math.floor((minutes % 1_440) / 60);
  const rest = minutes % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${rest} min`;
  if (minutes > 0) return `${rest} min`;
  return "< 1 min";
}

export function UsageResetCountdown({
  resetAt,
  serverNow,
  daily,
}: {
  resetAt: string;
  serverNow: string;
  daily: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const total = Math.max(0, Date.parse(resetAt) - Date.parse(serverNow));
  const [remaining, setRemaining] = useState(total);
  const refreshed = useRef(false);

  useEffect(() => {
    refreshed.current = false;
    const start = performance.now();
    const tick = () => {
      const next = Math.max(0, total - (performance.now() - start));
      setRemaining(next);
      if (next <= 0 && !refreshed.current) {
        // Al pasar la medianoche se recargan los contadores ya reiniciados.
        refreshed.current = true;
        router.refresh();
      }
    };
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [total, router]);

  return (
    <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted">
      {daily
        ? t("Los usos diarios se reinician en")
        : t("El consumo del plan se reinicia en")}{" "}
      <span className="text-ink">{remainingLabel(remaining)}</span>
    </p>
  );
}
