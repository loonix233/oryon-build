"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function DeploymentDeleteButton({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: string;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    const label = t(
      "¿Eliminar el despliegue «{name}»? Si está en marcha se detendrá y se cerrará su posición.",
    ).replace("{name}", t(name));

    if (!window.confirm(label)) return;

    setBusy(true);
    try {
      if (status === "running") {
        const stopResponse = await fetch(`/api/live/deployments/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "stop", closePosition: true }),
        });
        const stopPayload = (await stopResponse.json().catch(() => null)) as
          | { ok?: boolean; error?: string }
          | null;

        if (!stopResponse.ok || !stopPayload?.ok) {
          throw new Error(
            stopPayload?.error ?? t("No se pudo detener el despliegue."),
          );
        }
      }

      const response = await fetch(`/api/live/deployments/${id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        throw new Error(
          payload?.error ?? t("No se pudo eliminar el despliegue."),
        );
      }

      router.refresh();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : t("No se pudo eliminar el despliegue."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void remove()}
      disabled={busy}
      title={t("Eliminar despliegue")}
      aria-label={t("Eliminar despliegue")}
      className="absolute -right-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-down/40 bg-surface text-[14px] leading-none text-down shadow-sm transition hover:bg-down hover:text-paper disabled:opacity-50"
    >
      ×
    </button>
  );
}
