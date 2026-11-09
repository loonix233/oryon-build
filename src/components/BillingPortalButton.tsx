"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function BillingPortalButton({ label }: { label?: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string }
        | null;
      if (response.ok && payload?.ok && payload.url) {
        window.location.href = payload.url;
        return;
      }
      setError(payload?.error ?? t("No se pudo abrir el portal."));
    } catch {
      setError(t("Fallo de red al abrir el portal."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void open()}
        disabled={busy}
        className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
      >
        {busy ? t("Abriendo…") : t(label ?? "Gestionar suscripción")}
      </button>
      {error && (
        <span className="max-w-[260px] text-[10px] leading-tight text-down">
          {error}
        </span>
      )}
    </div>
  );
}
