"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { PauseIcon, PlayIcon } from "@/components/icons";

/**
 * Inicia o detiene un despliegue desde la propia tarjeta de /operar, sin
 * entrar en el detalle. En modo real pide confirmación antes de arrancar.
 */
export function DeploymentStartButton({
  id,
  status,
  mode,
}: {
  id: string;
  status: string;
  mode: string;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const running = status === "running";

  const act = async (action: "start" | "stop") => {
    if (action === "start" && mode === "live") {
      const confirmed = window.confirm(
        t("Este despliegue envía órdenes reales. ¿Iniciarlo ahora?"),
      );
      if (!confirmed) return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/live/deployments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        throw new Error(
          payload?.error ?? t("No se pudo cambiar el estado del despliegue."),
        );
      }

      router.refresh();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : t("No se pudo cambiar el estado del despliegue."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void act(running ? "stop" : "start")}
      disabled={busy}
      className={
        running
          ? "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-1.5 text-[11.5px] font-medium text-ink transition hover:border-down/40 hover:text-down disabled:opacity-50"
          : "inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
      }
    >
      {running ? (
        <PauseIcon className="h-3.5 w-3.5" />
      ) : (
        <PlayIcon className="h-3.5 w-3.5" />
      )}
      {busy
        ? running
          ? t("Deteniendo…")
          : t("Iniciando…")
        : running
          ? t("Detener")
          : t("Iniciar")}
    </button>
  );
}
