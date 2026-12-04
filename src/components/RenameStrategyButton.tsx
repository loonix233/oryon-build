"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Cambia el nombre de la estrategia desde la ficha o el despliegue.
 * El nombre se guarda en la estrategia y en la última versión (para el EA y
 * las exportaciones).
 */
export function RenameStrategyButton({
  strategyId,
  currentName,
  className = "",
}: {
  strategyId: string;
  currentName: string;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const rename = async () => {
    const next = window.prompt(t("Nuevo nombre del bot"), currentName);
    if (next === null) return;
    const name = next.trim().replace(/\s+/g, " ").slice(0, 80);
    if (!name || name === currentName.trim()) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/strategies/${strategyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        window.alert(payload?.error ?? t("No se pudo cambiar el nombre."));
        return;
      }
      router.refresh();
    } catch {
      window.alert(t("No se pudo cambiar el nombre."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void rename()}
      disabled={saving}
      className={
        className ||
        "rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent disabled:opacity-40"
      }
    >
      ✎ {saving ? t("Guardando.") : t("Renombrar")}
    </button>
  );
}
