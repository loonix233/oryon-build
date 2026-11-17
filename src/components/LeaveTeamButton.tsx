"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Salida voluntaria de una plaza de Equipo.
 *
 * Pide confirmación en la propia tarjeta y, al aceptar, libera la plaza. No
 * hace falta que el titular quite al miembro desde su panel.
 */
export function LeaveTeamButton({ membershipId }: { membershipId: string }) {
  const t = useT();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/team/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: membershipId }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo salir del equipo."));
        return;
      }
      router.refresh();
    } catch {
      setError(t("Fallo de red al salir del equipo."));
    } finally {
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-muted transition hover:border-down/40 hover:text-down"
      >
        {t("Salir del equipo")}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-down/25 bg-down/[0.04] p-4">
      <p className="text-[12px] font-medium text-ink">
        {t("¿Seguro que quieres salir del equipo?")}
      </p>
      <p className="mt-1 max-w-lg text-[11.5px] leading-relaxed text-muted">
        {t("Si sales, perderás esta plaza y volverás a tu plan anterior.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void leave()}
          disabled={busy}
          className="rounded-full bg-down px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-down/90 disabled:opacity-50"
        >
          {t("Sí, salir")}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={busy}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          {t("Cancelar")}
        </button>
      </div>
      {error && (
        <p className="mt-2 text-[11px] text-down" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
