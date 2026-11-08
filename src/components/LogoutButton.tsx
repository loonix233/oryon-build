"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function LogoutButton() {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
    >
      {busy ? t("Saliendo…") : t("Salir")}
    </button>
  );
}
