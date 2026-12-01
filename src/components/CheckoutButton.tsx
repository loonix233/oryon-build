"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { usePricingConsent } from "@/components/PricingConsent";

export function CheckoutButton({
  plan,
  label,
}: {
  plan: "pro" | "team" | "ultimate";
  label: string;
}) {
  const t = useT();
  const router = useRouter();
  const { accepted } = usePricingConsent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (busy || !accepted) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, acceptTerms: true }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string; upgraded?: boolean }
        | null;

      if (response.ok && payload?.ok && payload.upgraded) {
        router.push("/precios?checkout=upgraded");
        router.refresh();
        return;
      }

      if (response.ok && payload?.ok && payload.url) {
        window.location.href = payload.url;
        return;
      }

      setError(
        payload?.error ??
          t("No se pudo iniciar el pago."),
      );
    } catch {
      setError(t("Fallo de red al iniciar el pago."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy || !accepted}
        className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? t("Abriendo Stripe…") : t(label)}
      </button>
      <span className="text-[10px] text-muted/60">
        {t(
          "El impuesto final y la moneda se muestran en Stripe antes de pagar.",
        )}
      </span>
      {error && (
        <span className="max-w-[260px] text-[10px] leading-tight text-down">
          {error}
        </span>
      )}
    </div>
  );
}
