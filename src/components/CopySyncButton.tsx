"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function CopySyncButton({
  pages = 12,
  label,
  variant = "primary",
}: {
  pages?: number;
  label?: string;
  variant?: "primary" | "ghost";
}) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/copy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pages }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            saved?: number;
            candidates?: number;
            fetched?: number;
            errors?: string[];
          }
        | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? t("No se pudo actualizar el catálogo."));
      }

      const failed = data.errors?.length
        ? ` · ${data.errors.length} ${t("página(s) fallaron")}`
        : "";
      setMessage(
        `${data.saved ?? 0} ${t("señales actualizadas")} · ${data.candidates ?? 0} ${t("pasan el filtro")}${failed}`,
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Error inesperado."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className={
          variant === "primary"
            ? "rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
            : "rounded-full border border-line bg-surface px-4 py-1.5 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-60"
        }
      >
        {busy ? t("Leyendo MQL5…") : (label ?? t("Actualizar catálogo"))}
      </button>
      {message && (
        <p className="max-w-xs text-[10.5px] leading-relaxed text-up sm:text-right">
          {message}
        </p>
      )}
      {error && (
        <p className="max-w-xs text-[10.5px] leading-relaxed text-down sm:text-right">
          {error}
        </p>
      )}
    </div>
  );
}
