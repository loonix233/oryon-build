"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/components/I18nProvider";

export function FollowSignalButton({
  signalId,
  watched,
}: {
  signalId: string;
  watched: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [onList, setOnList] = useState(watched);
  const [, startTransition] = useTransition();

  async function toggle() {
    setBusy(true);
    try {
      const response = onList
        ? await fetch(`/api/copy/follows?signalId=${encodeURIComponent(signalId)}`, {
            method: "DELETE",
          })
        : await fetch("/api/copy/follows", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ signalId, status: "watching" }),
          });

      if (response.ok) {
        setOnList(!onList);
        startTransition(() => router.refresh());
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={
        onList
          ? "rounded-full border border-accent/40 bg-accent/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-accent transition hover:bg-accent/10 disabled:opacity-60"
          : "rounded-full border border-line px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted transition hover:border-accent/40 hover:text-accent disabled:opacity-60"
      }
    >
      {onList ? t("en seguimiento") : t("seguir")}
    </button>
  );
}
