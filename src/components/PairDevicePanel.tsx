"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

interface PairStatus {
  paired: boolean;
  url: string;
}

/**
 * Emparejamiento del PC con la web.
 *
 * Solo aparece en la app de escritorio. El usuario genera un código en la web
 * (pestaña Piloto → «Vincular este PC») y lo pega aquí; el código se canjea por
 * un token que se guarda en la carpeta de datos del PC.
 */
export function PairDevicePanel() {
  const t = useT();
  const [status, setStatus] = useState<PairStatus | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch("/api/desktop/pair", { cache: "no-store" });
        const data = (await response.json().catch(() => null)) as
          | { ok?: boolean; paired?: boolean; url?: string; error?: string }
          | null;
        if (!cancelled && data?.ok) {
          setStatus({
            paired: Boolean(data.paired),
            url: typeof data.url === "string" ? data.url : "",
          });
        }
      } catch {
        // Sin respuesta: se queda el estado inicial y el formulario sigue visible.
      }
    };

    const kick = setTimeout(() => void load(), 0);
    return () => {
      cancelled = true;
      clearTimeout(kick);
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/desktop/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; url?: string }
        | null;
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "No se pudo vincular el PC.");
      }
      setStatus({ paired: true, url: data.url ?? status?.url ?? "" });
      setMessage(
        t("PC vinculado. En unos segundos aparecerá conectado en la web."),
      );
      setCode("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo vincular el PC.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-line bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            {t("Control remoto")}
          </p>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            {status?.paired
              ? t("Este PC ya está vinculado")
              : t("Vincula este PC con la web")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-muted">
            {status?.paired
              ? t(
                  "La web puede enviar órdenes a este equipo. El piloto se ejecuta aquí, con MetaTrader 5 abierto.",
                )
              : t(
                  "La web no puede hablar con MetaTrader 5; tu PC sí. Genera un código en la web y pégalo aquí una sola vez.",
                )}
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            status?.paired
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {status?.paired ? t("vinculado") : t("sin vincular")}
        </span>
      </header>

      {status?.paired ? (
        <div className="mt-4 flex flex-col gap-2 border-t border-line/70 pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            {t("destino")} {status.url}
          </p>
          {message ? (
            <p className="text-[11px] text-accent">{message}</p>
          ) : null}
          <button
            type="button"
            onClick={() => setStatus({ ...status, paired: false })}
            className="self-start rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-accent/40 hover:text-ink"
          >
            {t("Vincular con otro código")}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 border-t border-line/70 pt-4">
          <ol className="list-inside list-decimal text-[12px] leading-[1.8] text-muted">
            <li>
              {t("En el navegador, abre")}{" "}
              <span className="font-mono text-[11px] text-ink">
                {status?.url ?? t("la web de Oryon")}
              </span>{" "}
              {t("y entra en")} <em>{t("Piloto automático")}</em>.
            </li>
            <li>{t("Pulsa «Vincular este PC» y copia el código de 8 caracteres.")}</li>
            <li>{t("Pégalo aquí.")}</li>
          </ol>

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                {t("código")}
              </span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t("ABCD-EFGH")}
                autoComplete="off"
                spellCheck={false}
                className="field w-44 font-mono uppercase tracking-[0.18em]"
              />
            </label>
            <button
              type="submit"
              disabled={busy || code.replace(/[^A-Za-z0-9]/g, "").length !== 8}
              className="rounded-full bg-accent px-5 py-2 text-[12px] text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? t("Vinculando…") : t("Vincular este PC")}
            </button>
          </div>

          {error ? (
            <p className="mt-3 text-[11px] text-down">{error}</p>
          ) : null}
          {message ? (
            <p className="mt-3 text-[11px] text-accent">{message}</p>
          ) : null}
        </form>
      )}
    </section>
  );
}
