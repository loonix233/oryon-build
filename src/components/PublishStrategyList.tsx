"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface PublishListItem {
  id: string;
  name: string;
  versionId: string | null;
  isPublic: boolean;
}

export function PublishStrategyList({
  strategies,
}: {
  strategies: PublishListItem[];
}) {
  const t = useT();
  const [items, setItems] = useState(strategies);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unpublish = async (item: PublishListItem) => {
    if (!item.versionId || busyId) return;
    if (
      !window.confirm(
        t(
          "¿Despublicar esta estrategia? Dejará de aparecer en la biblioteca pública.",
        ),
      )
    ) {
      return;
    }

    setBusyId(item.id);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`/api/strategies/${item.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId: item.versionId,
          public: false,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo despublicar."));
        return;
      }

      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, isPublic: false } : entry,
        ),
      );
      setFeedback(t("Estrategia despublicada."));
    } catch {
      setError(t("Fallo de red al despublicar."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-4">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
        {t("Tus estrategias guardadas")}
      </p>

      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {items.slice(0, 6).map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-line/60 bg-surface px-3 py-2 text-[12px]"
          >
            <div className="min-w-0">
              <span className="block truncate text-ink/85">{item.name}</span>
              {item.isPublic ? (
                <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-up">
                  {t("publicada")}
                </span>
              ) : null}
            </div>

            {item.isPublic ? (
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/strategies/${item.id}#publicar`}
                  className="text-[10.5px] text-accent hover:underline"
                >
                  {t("Editar")}
                </Link>
                <button
                  type="button"
                  onClick={() => void unpublish(item)}
                  disabled={busyId === item.id}
                  className="rounded-full border border-down/30 px-3 py-1 text-[10.5px] text-down transition hover:bg-down/5 disabled:opacity-50"
                >
                  {busyId === item.id ? t("Quitando…") : t("Despublicar")}
                </button>
              </div>
            ) : (
              <Link
                href={`/strategies/${item.id}#publicar`}
                className="shrink-0 rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-[10.5px] text-accent transition hover:bg-accent/10"
              >
                {t("Publicar")}
              </Link>
            )}
          </li>
        ))}
      </ul>

      {items.length > 6 ? (
        <Link
          href="/strategies"
          className="mt-2 inline-block text-[11px] text-accent hover:underline"
        >
          {t("Ver todas")}
        </Link>
      ) : null}

      {feedback ? (
        <p className="mt-2 text-[11px] text-up">{feedback}</p>
      ) : null}
      {error ? (
        <p className="mt-2 text-[11px] text-down">{error}</p>
      ) : null}
    </div>
  );
}
