"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

interface TwoFactorPanelProps {
  initial: {
    enabled: boolean;
    enabledAt: string | null;
    recoveryCodesRemaining: number;
  };
}

type Mode = "view" | "setup" | "disable" | "regenerate" | "codes";

interface ApiPayload {
  ok?: boolean;
  error?: string;
  secret?: string;
  uri?: string;
  recoveryCodes?: string[];
}

const INPUT =
  "rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent/60 focus:outline-none";
const BUTTON =
  "self-start rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50";
const GHOST =
  "self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50";

/**
 * Alta, baja y códigos de recuperación del segundo factor.
 *
 * El secreto y los códigos de recuperación solo se muestran una vez. Si el
 * usuario cierra esta pantalla antes de guardarlos, puede regenerarlos con su
 * contraseña y un código vigente.
 */
export function TwoFactorPanel({ initial }: TwoFactorPanelProps) {
  const router = useRouter();
  const t = useT();

  const [enabled, setEnabled] = useState(initial.enabled);
  const [enabledAt, setEnabledAt] = useState(initial.enabledAt);
  const [remaining, setRemaining] = useState(initial.recoveryCodesRemaining);

  const [mode, setMode] = useState<Mode>("view");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<{ secret: string; uri: string } | null>(
    null,
  );
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  function resetForms() {
    setPassword("");
    setCode("");
    setError(null);
    setBusy(false);
    setCopied(false);
  }

  function startMode(next: Mode) {
    resetForms();
    setPending(null);
    setRecoveryCodes(null);
    setMode(next);
  }

  async function call(path: string, body: unknown): Promise<ApiPayload | null> {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await response.json().catch(() => null)) as ApiPayload | null;
  }

  async function beginSetup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const data = await call("/api/auth/two-factor/setup", { password });
      if (!data?.ok || !data.secret || !data.uri) {
        setError(
          data?.error ? t(data.error) : t("No se pudo iniciar la activación."),
        );
        return;
      }
      setPending({ secret: data.secret, uri: data.uri });
      setPassword("");
    } catch {
      setError(t("No hay conexión con el servidor."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnable(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const data = await call("/api/auth/two-factor/enable", { code });
      if (!data?.ok || !data.recoveryCodes) {
        setError(
          data?.error ? t(data.error) : t("No se pudo activar el segundo factor."),
        );
        return;
      }
      setEnabled(true);
      setEnabledAt(new Date().toISOString());
      setRemaining(data.recoveryCodes.length);
      setRecoveryCodes(data.recoveryCodes);
      setPending(null);
      setCode("");
      setMode("codes");
    } catch {
      setError(t("No hay conexión con el servidor."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDisable(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const data = await call("/api/auth/two-factor/disable", { password, code });
      if (!data?.ok) {
        setError(
          data?.error
            ? t(data.error)
            : t("No se pudo desactivar el segundo factor."),
        );
        return;
      }
      setEnabled(false);
      setEnabledAt(null);
      setRemaining(0);
      startMode("view");
      router.refresh();
    } catch {
      setError(t("No hay conexión con el servidor."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRegenerate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const data = await call("/api/auth/two-factor/recovery-codes", {
        password,
        code,
      });
      if (!data?.ok || !data.recoveryCodes) {
        setError(
          data?.error
            ? t(data.error)
            : t("No se pudieron regenerar los códigos."),
        );
        return;
      }
      setRecoveryCodes(data.recoveryCodes);
      setRemaining(data.recoveryCodes.length);
      setCode("");
      setMode("codes");
    } catch {
      setError(t("No hay conexión con el servidor."));
    } finally {
      setBusy(false);
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function finishCodes() {
    setRecoveryCodes(null);
    startMode("view");
    router.refresh();
  }

  return (
    <section className="card-shadow mb-6 rounded-xl border border-line bg-surface">
      <header className="border-b border-line px-6 py-5 sm:px-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
          {t("seguridad")}
        </p>
        <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
          {t("Segundo factor (2FA)")}
        </h2>
        <p className="mt-2 max-w-2xl text-[12px] leading-[1.8] text-muted">
          {t(
            "Además de la contraseña, Oryon pedirá un código temporal de tu aplicación de autenticación. Recomendado si ejecutas operaciones reales.",
          )}
        </p>
      </header>

      <div className="flex flex-col gap-4 px-6 py-6 sm:px-8">
        {recoveryCodes ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-[12px] leading-relaxed text-ink">
              <strong className="font-medium">
                {t("Guarda estos códigos ahora.")}
              </strong>{" "}
              {t(
                "No se volverán a mostrar. Cada uno sirve una sola vez si pierdes el teléfono.",
              )}
            </div>

            <div className="grid gap-2 rounded-lg border border-line bg-paper/60 p-4 font-mono text-[13px] text-ink sm:grid-cols-2">
              {recoveryCodes.map((recoveryCode) => (
                <span key={recoveryCode} className="tracking-[0.12em]">
                  {recoveryCode}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => copyText(recoveryCodes.join("\n"))}
                className={GHOST}
              >
                {copied ? t("Copiados") : t("Copiar códigos")}
              </button>
              <button type="button" onClick={finishCodes} className={BUTTON}>
                {t("He guardado los códigos")}
              </button>
            </div>

            <p className="text-[11px] text-muted">
              {t("Códigos restantes:")} {remaining}
            </p>
          </div>
        ) : mode === "setup" ? (
          pending ? (
            <form onSubmit={confirmEnable} className="flex flex-col gap-4">
              <ol className="flex list-decimal flex-col gap-3 pl-5 text-[12.5px] leading-relaxed text-muted">
                <li>
                  {t(
                    "Añade esta clave en Google Authenticator, Authy, 1Password o Bitwarden:",
                  )}
                </li>
                <li>
                  {t(
                    "Cuando la aplicación muestre Oryon, escribe el código de 6 dígitos para confirmar.",
                  )}
                </li>
              </ol>

              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper/60 px-4 py-3">
                <code className="break-all font-mono text-[13px] tracking-[0.08em] text-ink">
                  {pending.secret}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(pending.secret)}
                  className="text-[11.5px] text-accent transition hover:underline"
                >
                  {copied ? t("Copiada") : t("Copiar clave")}
                </button>
              </div>

              <a
                href={pending.uri}
                className="text-[11.5px] text-accent transition hover:underline"
              >
                {t("Abrir en la aplicación de autenticación")}
              </a>

              <label className="flex flex-col gap-2 text-[12px] text-muted">
                {t("Código de 6 dígitos")}
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="123456"
                  className={`${INPUT} font-mono tracking-[0.2em]`}
                  required
                />
              </label>

              {error ? <p className="text-[12px] text-down">{error}</p> : null}

              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busy} className={BUTTON}>
                  {busy ? t("Comprobando…") : t("Activar 2FA")}
                </button>
                <button
                  type="button"
                  onClick={() => startMode("view")}
                  className={GHOST}
                >
                  {t("Cancelar")}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={beginSetup} className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 text-[12px] text-muted">
                {t("Confirma tu contraseña para empezar")}
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={INPUT}
                  required
                />
              </label>

              {error ? <p className="text-[12px] text-down">{error}</p> : null}

              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busy} className={BUTTON}>
                  {busy ? t("Generando…") : t("Continuar")}
                </button>
                <button
                  type="button"
                  onClick={() => startMode("view")}
                  className={GHOST}
                >
                  {t("Cancelar")}
                </button>
              </div>
            </form>
          )
        ) : mode === "disable" || mode === "regenerate" ? (
          <form
            onSubmit={mode === "disable" ? confirmDisable : confirmRegenerate}
            className="flex flex-col gap-4"
          >
            <p className="text-[12.5px] leading-relaxed text-muted">
              {mode === "disable"
                ? t(
                    "Al desactivarlo, la cuenta volverá a entrar solo con la contraseña.",
                  )
                : t(
                    "Los códigos anteriores dejarán de servir. Se generarán diez nuevos.",
                  )}
            </p>

            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t("Contraseña")}
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={INPUT}
                required
              />
            </label>

            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t("Código actual o código de recuperación")}
              <input
                type="text"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className={INPUT}
                required
              />
            </label>

            {error ? <p className="text-[12px] text-down">{error}</p> : null}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy}
                className={
                  mode === "disable"
                    ? "self-start rounded-full bg-down px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-down/90 disabled:opacity-50"
                    : BUTTON
                }
              >
                {busy
                  ? t("Guardando…")
                  : mode === "disable"
                    ? t("Desactivar 2FA")
                    : t("Generar códigos nuevos")}
              </button>
              <button
                type="button"
                onClick={() => startMode("view")}
                className={GHOST}
              >
                {t("Cancelar")}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={
                  enabled
                    ? "rounded-full border border-accent/30 bg-accent/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-accent"
                    : "rounded-full border border-line bg-paper/60 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted"
                }
              >
                {enabled ? t("activado") : t("desactivado")}
              </span>
              {enabled && enabledAt ? (
                <span className="text-[11.5px] text-muted">
                  {t("Desde")} {enabledAt.slice(0, 10)}
                </span>
              ) : null}
              {enabled ? (
                <span className="text-[11.5px] text-muted">
                  {t("Códigos de recuperación:")} {remaining}
                </span>
              ) : null}
            </div>

            {remaining === 0 && enabled ? (
              <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
                {t(
                  "No te quedan códigos de recuperación. Genera otros para no perder el acceso si falla el teléfono.",
                )}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              {enabled ? (
                <>
                  <button
                    type="button"
                    onClick={() => startMode("regenerate")}
                    className={BUTTON}
                  >
                    {t("Regenerar códigos")}
                  </button>
                  <button
                    type="button"
                    onClick={() => startMode("disable")}
                    className={GHOST}
                  >
                    {t("Desactivar 2FA")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => startMode("setup")}
                  className={BUTTON}
                >
                  {t("Activar 2FA")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
