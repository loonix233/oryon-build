"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function DeleteAllStrategiesButton({ count }: { count: number }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const removeAll = async () => {
    const label = t(
      "¿Eliminar las {count} estrategias? Se borrarán también sus versiones, backtests y despliegues. Los despliegues en marcha se detendrán y cerrarán sus posiciones.",
    ).replace("{count}", String(count));

    if (!window.confirm(label)) return;

    setBusy(true);
    try {
      const response = await fetch("/api/strategies", { method: "DELETE" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; deleted?: number; errors?: string[]; error?: string }
        | null;

      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? t("No se pudieron eliminar las estrategias."));
      }

      if (payload.errors && payload.errors.length > 0) {
        window.alert(payload.errors.join("\n"));
      }

      router.refresh();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : t("No se pudieron eliminar las estrategias."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void removeAll()}
      disabled={busy}
      className="rounded-full border border-down/40 bg-down/5 px-3 py-1 text-[10.5px] text-down transition hover:border-down/70 hover:bg-down/10 disabled:opacity-50"
    >
      {busy ? t("Eliminando…") : t("Eliminar todos")}
    </button>
  );
}
