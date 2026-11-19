"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function CheckoutButton({
  plan,
  label,
}: {
  plan: "pro" | "team" | "ultimate";
  label: string;
}) {
  const t = useT();
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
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
      <label className="flex max-w-[310px] cursor-pointer items-start gap-2 text-[10px] leading-relaxed text-muted">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
          className="mt-0.5 shrink-0"
        />
        <span>
          {t("Acepto los")}{" "}
          <Link href="/legal/terminos" className="text-accent hover:underline">
            {t("términos")}
          </Link>{" "}
          {t("y la")}{" "}
          <Link
            href="/legal/privacidad"
            className="text-accent hover:underline"
          >
            {t("política de privacidad")}
          </Link>
          . {t("Solicito el acceso inmediato y entiendo que, al empezar, pierdo el desistimiento de 14 días cuando la ley lo permita.")}{" "}
          <Link
            href="/legal/reembolsos"
            className="text-accent hover:underline"
          >
            {t("Más información")}
          </Link>
          .
        </span>
      </label>
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy || !accepted}
        className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? t("Abriendo Stripe…") : t(label)}
      </button>
      {!accepted && (
        <span className="text-[10px] text-muted/60">
          {t("Marca la casilla para continuar.")}
        </span>
      )}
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
