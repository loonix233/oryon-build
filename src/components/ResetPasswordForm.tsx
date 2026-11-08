"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useT } from "@/components/I18nProvider";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const t = useT();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError(t("Las contraseñas no coinciden."));
      return;
    }

    if (password.length < 8) {
      setError(t("La contraseña necesita al menos 8 caracteres."));
      return;
    }

    setBusy(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(
          data.error
            ? t(data.error)
            : t("No se pudo cambiar la contraseña."),
        );
        return;
      }

      router.replace("/lab");
      router.refresh();
    } catch {
      setError(t("No hay conexión con el servidor. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("nueva contraseña")}
          </span>
          <span className="text-[10px] text-muted/70">{t("Mínimo 8 caracteres")}</span>
        </span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
          className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("repetir contraseña")}
        </span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          placeholder="••••••••"
          className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 rounded-full bg-accent px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? t("Guardando…") : t("Cambiar contraseña y entrar")}
      </button>

      <Link
        href="/recuperar"
        className="text-center text-[11.5px] text-muted transition hover:text-ink"
      >
        {t("Pedir otro enlace")}
      </Link>
    </form>
  );
}
