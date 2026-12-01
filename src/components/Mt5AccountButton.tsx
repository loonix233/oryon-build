"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Cambia la cuenta demo/real del terminal de MT5 sin salir de Oryon.
 *
 * El formulario viaja al puente local, que llama a mt5.login(). La contraseña
 * no se guarda en la base de datos de Oryon.
 */
export function Mt5AccountButton({
  login,
  server,
  onChanged,
  className,
}: {
  login?: number;
  server?: string;
  onChanged?: () => void;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [formLogin, setFormLogin] = useState(login ? String(login) : "");
  const [formServer, setFormServer] = useState(server ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError("");
    setDone("");
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch("/api/live/account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          login: Number(formLogin),
          password,
          server: formServer.trim(),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        account?: { login?: number; server?: string };
      } | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error ?? t("No se pudo cambiar la cuenta."));
        return;
      }
      setPassword("");
      setDone(
        `${t("Cuenta cambiada.")} ${data.account?.login ?? formLogin} · ${
          data.account?.server ?? formServer
        }`,
      );
      onChanged?.();
      router.refresh();
    } catch {
      setError(t("No se pudo cambiar la cuenta."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError("");
          setDone("");
        }}
        className={
          className ??
          "rounded-full border border-line bg-surface px-3 py-1 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
        }
      >
        {t("Cambiar cuenta")}
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm"
              onClick={close}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t("Cambiar cuenta de MetaTrader 5")}
                className="card-shadow-sm w-full max-w-md rounded-xl border border-line bg-surface"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 border-b border-line/70 px-5 py-3.5">
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
                      {t("MetaTrader 5")}
                    </p>
                    <p className="mt-1 text-[15px] leading-tight text-ink">
                      {t("Cambiar cuenta de MetaTrader 5")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t("Cerrar")}
                    className="rounded-full px-1.5 text-[16px] leading-none text-muted transition hover:text-ink"
                  >
                    ×
                  </button>
                </div>

                <div className="flex flex-col gap-3 px-5 py-4">
                  <p className="rounded-lg border border-accent/25 bg-accent/[0.04] px-3 py-2 text-[11px] leading-relaxed text-muted">
                    {t(
                      "Se cerrará la sesión de la cuenta actual en MT5. Los despliegues en marcha pueden fallar hasta que se reconecten.",
                    )}
                  </p>

                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("Cuenta")}
                    </span>
                    <input
                      className="field font-mono"
                      value={formLogin}
                      onChange={(event) =>
                        setFormLogin(event.target.value.replace(/[^0-9]/g, ""))
                      }
                      inputMode="numeric"
                      autoComplete="off"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("Contraseña")}
                    </span>
                    <input
                      type="password"
                      className="field"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("Servidor")}
                    </span>
                    <input
                      className="field"
                      value={formServer}
                      onChange={(event) => setFormServer(event.target.value)}
                      placeholder="VantageMarkets-Demo"
                      autoComplete="off"
                    />
                  </label>

                  <p className="text-[10px] leading-relaxed text-muted/70">
                    {t("La contraseña no se guarda.")}
                  </p>

                  {error ? (
                    <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11px] leading-relaxed text-down">
                      {error}
                    </p>
                  ) : null}
                  {done ? (
                    <p className="rounded-lg border border-up/30 bg-up/5 px-3 py-2 text-[11px] leading-relaxed text-up">
                      {done}
                    </p>
                  ) : null}

                  <div className="mt-1 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={close}
                      disabled={busy}
                      className="rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:text-ink disabled:opacity-50"
                    >
                      {t("Cerrar")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void submit()}
                      disabled={busy || !formLogin || !password || !formServer.trim()}
                      className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
                    >
                      {busy ? t("Cambiando…") : t("Cambiar cuenta")}
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
