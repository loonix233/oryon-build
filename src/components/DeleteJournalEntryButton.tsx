"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function DeleteJournalEntryButton({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    if (!window.confirm(t("¿Eliminar esta entrada del diario?"))) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/journal/${id}`, { method: "DELETE" });
      if (response.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void remove()}
      disabled={busy}
      className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60 transition hover:text-down disabled:opacity-50"
    >
      {busy ? t("Eliminando…") : t("Eliminar")}
    </button>
  );
}
