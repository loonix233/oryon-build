"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function ImportPresetsButton({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/strategies/seed", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string }
        | null;

      if (!response.ok) {
        setError(t("No se pudieron importar los ejemplos."));
        return;
      }

      if (payload?.message) setNotice(payload.message);
      router.refresh();
    } catch {
      setError(t("No se pudieron importar los ejemplos."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-center">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className={className}
      >
        {busy ? t("Importando…") : label}
      </button>
      {error && <span className="mt-1 text-[10px] text-down">{error}</span>}
      {notice && (
        <span className="mt-1 max-w-[220px] text-center text-[10px] leading-tight text-muted">
          {t(notice)}
        </span>
      )}
    </span>
  );
}
