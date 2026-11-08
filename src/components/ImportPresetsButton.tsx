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

  const run = async () => {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/strategies/seed", { method: "POST" });

      if (!response.ok) {
        setError(t("No se pudieron importar los ejemplos."));
        return;
      }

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
    </span>
  );
}
