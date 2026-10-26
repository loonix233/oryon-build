"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteStrategyButton({
  strategyId,
  name,
  redirectTo,
  variant = "ghost",
}: {
  strategyId: string;
  name: string;
  redirectTo?: string;
  variant?: "ghost" | "inline";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (
      !window.confirm(
        `¿Eliminar «${name}» con todas sus versiones y ejecuciones? No se puede deshacer.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/strategies/${encodeURIComponent(strategyId)}`,
        { method: "DELETE" },
      );

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(payload?.error ?? "No se pudo eliminar.");
        return;
      }

      if (redirectTo) {
        router.push(redirectTo);
      } else {
        router.refresh();
      }
    } catch {
      setError("No se pudo eliminar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className={
          variant === "inline"
            ? "font-mono text-[10px] uppercase tracking-[0.14em] text-muted/70 transition hover:text-down disabled:opacity-50"
            : "rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
        }
      >
        {busy ? "Eliminando…" : "Eliminar"}
      </button>
      {error && <span className="mt-1 text-[10px] text-down">{error}</span>}
    </span>
  );
}
