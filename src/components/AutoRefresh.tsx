"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Recarga los datos del servidor cada `seconds` segundos y muestra la cuenta
 * atrás. Se usa en páginas con datos que cambian solos (monitores, alertas).
 */
export function AutoRefresh({
  seconds = 30,
  title,
}: {
  seconds?: number;
  title?: string;
}) {
  const router = useRouter();
  const t = useT();
  const [remaining, setRemaining] = useState(seconds);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let left = seconds;

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        left = seconds;
        setRemaining(left);
        return;
      }

      left -= 1;
      if (left <= 0) {
        left = seconds;
        setRefreshing(true);
        router.refresh();
        window.setTimeout(() => setRefreshing(false), 900);
      }
      setRemaining(left);
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [router, seconds]);

  return (
    <span
      className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted/60"
      title={title}
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          refreshing ? "animate-ping bg-accent" : "animate-pulse bg-up/70"
        }`}
      />
      {refreshing
        ? t("Actualizando…")
        : `${t("Actualiza en")} ${remaining} s`}
    </span>
  );
}
