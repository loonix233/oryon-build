"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function CheckoutButton({
  plan,
  founder = false,
  label,
}: {
  plan: "pro" | "team";
  founder?: boolean;
  label: string;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, founder }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string; waitlist?: boolean }
        | null;

      if (response.ok && payload?.ok && payload.url) {
        window.location.href = payload.url;
        return;
      }

      setError(
        payload?.error ??
          t("No se pudo iniciar el pago. Prueba la lista de espera."),
      );
      if (payload?.waitlist) {
        document.getElementById("waitlist")?.scrollIntoView({
          behavior: "smooth",
        });
      }
    } catch {
      setError(t("Fallo de red al iniciar el pago."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
      >
        {busy ? t("Abriendo Stripe…") : t(label)}
      </button>
      {error && (
        <span className="max-w-[220px] text-[10px] leading-tight text-down">
          {error}
        </span>
      )}
    </div>
  );
}
