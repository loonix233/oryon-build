"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function MonitorActions({
  id,
  enabled,
}: {
  id: string;
  enabled: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(
    action: "run" | "toggle" | "delete",
  ): Promise<void> {
    setBusy(action);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(
        action === "run" ? `/api/monitors/${id}/run` : `/api/monitors/${id}`,
        {
          method:
            action === "run"
              ? "POST"
              : action === "toggle"
                ? "PATCH"
                : "DELETE",
          headers:
            action === "toggle" ? { "Content-Type": "application/json" } : {},
          body:
            action === "toggle"
              ? JSON.stringify({ enabled: !enabled })
              : undefined,
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            result?: { status?: string; summary?: string };
          }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo completar la acción."));
        return;
      }
      if (action === "run" && payload.result?.status === "alert") {
        void window.oryonDesktop?.notify({
          title: t("Alerta del monitor"),
          body: payload.result.summary ?? t("La estrategia cruzó un umbral."),
        });
      }
      setMessage(
        action === "run"
          ? payload.result?.summary ??
              t("Comprobación completada.")
          : action === "toggle"
            ? enabled
              ? t("Monitor pausado.")
              : t("Monitor activado.")
            : t("Monitor eliminado."),
      );
      router.refresh();
    } catch {
      setError(t("Fallo de red."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void call("run")}
          disabled={busy !== null}
          className="rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          {busy === "run" ? t("Comprobando…") : t("Comprobar ahora")}
        </button>
        <button
          type="button"
          onClick={() => void call("toggle")}
          disabled={busy !== null}
          className="rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          {enabled ? t("Pausar") : t("Activar")}
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t("¿Eliminar este monitor y su historial?"))) {
              void call("delete");
            }
          }}
          disabled={busy !== null}
          className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60 transition hover:text-down disabled:opacity-50"
        >
          {t("Eliminar")}
        </button>
      </div>
      {message && (
        <p className="max-w-xs text-right text-[10px] leading-relaxed text-up">
          {message}
        </p>
      )}
      {error && (
        <p className="max-w-xs text-right text-[10px] leading-relaxed text-down">
          {error}
        </p>
      )}
    </div>
  );
}
