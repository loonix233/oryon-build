"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function DeleteStrategyButton({
  strategyId,
  name,
  redirectTo,
  variant = "ghost",
}: {
  strategyId: string;
  name: string;
  redirectTo?: string;
  variant?: "ghost" | "inline" | "cross";
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (
      !window.confirm(
        `${t("¿Eliminar")} «${name}»${t(" con todas sus versiones y ejecuciones? No se puede deshacer.")}`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/strategies/${encodeURIComponent(strategyId)}`,
        { method: "DELETE" },
      );

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        const message = payload?.error ?? "No se pudo eliminar.";
        if (variant === "cross") window.alert(message);
        else setError(message);
        return;
      }

      if (redirectTo) {
        router.push(redirectTo);
      } else {
        router.refresh();
      }
    } catch {
      const message = t("No se pudo eliminar.");
      if (variant === "cross") window.alert(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  if (variant === "cross") {
    return (
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        title={t("Eliminar estrategia")}
        aria-label={t("Eliminar estrategia")}
        className="absolute -right-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-down/40 bg-surface text-[14px] leading-none text-down shadow-sm transition hover:bg-down hover:text-paper disabled:opacity-50"
      >
        ×
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className={
          variant === "inline"
            ? "font-mono text-[10px] uppercase tracking-[0.14em] text-muted/70 transition hover:text-down disabled:opacity-50"
            : "rounded-full border border-line px-4 py-1.5 text-[12px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
        }
      >
        {busy ? t("Eliminando…") : t("Eliminar")}
      </button>
      {error && <span className="mt-1 text-[10px] text-down">{error}</span>}
    </span>
  );
}
