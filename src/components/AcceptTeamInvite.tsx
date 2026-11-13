"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function AcceptTeamInvite({ token }: { token: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/team/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo aceptar la invitación."));
        return;
      }
      router.push("/equipo");
      router.refresh();
    } catch {
      setError(t("Fallo de red al aceptar la invitación."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => void accept()}
        disabled={busy}
        className="w-fit rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
      >
        {busy ? t("Uniéndome…") : t("Unirme al equipo")}
      </button>
      {error && <p className="text-[11.5px] text-down">{error}</p>}
    </div>
  );
}
