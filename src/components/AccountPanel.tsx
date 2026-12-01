"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { MailSettingsPanel } from "@/components/MailSettingsPanel";
import { NotificationSettingsPanel } from "@/components/NotificationSettingsPanel";
import { PasswordInput } from "@/components/PasswordInput";
import { PasswordStrength } from "@/components/PasswordStrength";
import { PublicProfilePanel } from "@/components/PublicProfilePanel";
import { needsWeakAcceptance } from "@/lib/auth/password-policy";

interface AccountPanelProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    emailVerifiedAt: Date | null;
  };
  stats: { strategies: number; deployments: number; aiProposals: number };
  /** El correo de salida es del operador: el resto no ve ni toca esa tarjeta. */
  canManageMail?: boolean;
}

export function AccountPanel({
  user,
  stats,
  canManageMail = false,
}: AccountPanelProps) {
  const router = useRouter();
  const t = useT();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [weakAccepted, setWeakAccepted] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordOk, setPasswordOk] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [deleteEmail, setDeleteEmail] = useState(user.email);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  async function resendVerification() {
    setVerifyMessage(null);
    setVerifyError(null);
    setVerifyLoading(true);

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        setVerifyError(
          data.error ? t(data.error) : t("No se pudo enviar el correo."),
        );
        return;
      }

      setVerifyMessage(data.message ?? t("Correo enviado."));
    } catch {
      setVerifyError(t("No hay conexión con el servidor."));
    } finally {
      setVerifyLoading(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordOk(false);

    if (needsWeakAcceptance(newPassword) && !weakAccepted) {
      setPasswordError(
        t(
          "Marca la casilla para usar una contraseña débil o elige una más fuerte.",
        ),
      );
      return;
    }

    setPasswordLoading(true);

    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          acceptWeakPassword:
            weakAccepted && needsWeakAcceptance(newPassword),
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setPasswordError(
          data.error
            ? t(data.error)
            : t("No se pudo cambiar la contraseña."),
        );
        return;
      }

      setPasswordOk(true);
      setCurrentPassword("");
      setNewPassword("");
      setWeakAccepted(false);
    } catch {
      setPasswordError(t("Fallo de red al cambiar la contraseña."));
    } finally {
      setPasswordLoading(false);
    }
  }

  async function exportData() {
    try {
      const response = await fetch("/api/account/export");
      if (!response.ok) return;
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `oryon-export-${Date.now()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // Silencioso
    }
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    setDeleteError(null);

    if (deleteEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteError(t("El correo no coincide con el de esta cuenta."));
      return;
    }

    setDeleteLoading(true);

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setDeleteError(
          data.error ? t(data.error) : t("No se pudo borrar la cuenta."),
        );
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setDeleteError(t("Fallo de red al borrar la cuenta."));
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <>
      {canManageMail ? <MailSettingsPanel defaultEmail={user.email} /> : null}

      <NotificationSettingsPanel />

      <PublicProfilePanel />

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col gap-6 lg:contents">
        <section className="card-shadow rounded-xl border border-line bg-surface lg:col-start-1 lg:row-start-1">
          <header className="border-b border-line px-6 py-5 sm:px-8">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
              {t("perfil")}
            </p>
            <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
              {t("Datos de la cuenta")}
            </h2>
          </header>
          <div className="flex flex-col gap-4 px-6 py-6 sm:px-8">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
                {t("correo")}
              </p>
              <p className="mt-2 text-[14px] text-ink">{user.email}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {user.emailVerifiedAt ? (
                  <span className="rounded-full border border-accent/30 bg-accent/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-accent">
                    {t("verificado")}
                  </span>
                ) : (
                  <>
                    <span className="rounded-full border border-down/30 bg-down/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-down">
                      {t("pendiente")}
                    </span>
                    <button
                      type="button"
                      onClick={resendVerification}
                      disabled={verifyLoading}
                      className="text-[11.5px] text-accent transition hover:underline disabled:opacity-50"
                    >
                      {verifyLoading
                        ? t("Enviando…")
                        : t("Reenviar correo de verificación")}
                    </button>
                  </>
                )}
              </div>
              {verifyMessage ? (
                <p className="mt-2 text-[11.5px] text-accent">{verifyMessage}</p>
              ) : null}
              {verifyError ? (
                <p className="mt-2 text-[11.5px] text-down">{verifyError}</p>
              ) : null}
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
                {t("nombre")}
              </p>
              <p className="mt-2 text-[14px] text-ink">
                {user.name ?? t("Sin nombre")}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-line px-4 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
                  {t("estrategias")}
                </p>
                <p className="mt-2 text-[18px] text-ink">{stats.strategies}</p>
              </div>
              <div className="rounded-lg border border-line px-4 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
                  {t("despliegues")}
                </p>
                <p className="mt-2 text-[18px] text-ink">{stats.deployments}</p>
              </div>
              <div className="rounded-lg border border-line px-4 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
                  {t("propuestas IA")}
                </p>
                <p className="mt-2 text-[18px] text-ink">{stats.aiProposals}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="card-shadow rounded-xl border border-line bg-surface lg:col-start-1 lg:row-start-2">
          <header className="border-b border-line px-6 py-5 sm:px-8">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
              {t("seguridad")}
            </p>
            <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
              {t("Cambiar contraseña")}
            </h2>
          </header>
          <form
            onSubmit={changePassword}
            className="flex flex-col gap-4 px-6 py-6 sm:px-8"
          >
            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t("Contraseña actual")}
              <PasswordInput
                name="current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={setCurrentPassword}
                className="rounded-lg border border-line bg-surface py-2 pl-3 text-[13px] text-ink focus:border-accent/60 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t(
                "Nueva contraseña (recomendado: 8 caracteres, una mayúscula, una minúscula y un número)",
              )}
              <PasswordInput
                name="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={setNewPassword}
                className="rounded-lg border border-line bg-surface py-2 pl-3 text-[13px] text-ink focus:border-accent/60 focus:outline-none"
              />
            </label>
            <PasswordStrength
              value={newPassword}
              accepted={weakAccepted}
              onAcceptedChange={setWeakAccepted}
            />
            {passwordError ? (
              <p className="text-[12px] text-down">{passwordError}</p>
            ) : null}
            {passwordOk ? (
              <p className="text-[12px] text-accent">
                {t(
                  "Contraseña actualizada. Se han cerrado las demás sesiones.",
                )}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={
                passwordLoading ||
                (needsWeakAcceptance(newPassword) && !weakAccepted)
              }
              className="self-start rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {passwordLoading ? t("Guardando…") : t("Actualizar contraseña")}
            </button>
          </form>
        </section>
      </div>

      <div className="flex flex-col gap-6 lg:contents">
        <section className="card-shadow rounded-xl border border-line bg-surface lg:col-start-2 lg:row-start-1">
          <header className="border-b border-line px-6 py-5 sm:px-8">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
              {t("datos")}
            </p>
            <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
              {t("Exportar")}
            </h2>
            <p className="mt-2 text-[12px] leading-[1.8] text-muted">
              {t(
                "Descarga un JSON con usuario, estrategias, versiones, backtests, despliegues, eventos, órdenes, snapshots y propuestas IA.",
              )}
            </p>
          </header>
          <div className="px-6 py-6 sm:px-8">
            <button
              type="button"
              onClick={exportData}
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Descargar exportación JSON")}
            </button>
          </div>
        </section>

        <section className="card-shadow rounded-xl border border-down/30 bg-surface lg:col-start-2 lg:row-start-2">
          <header className="border-b border-down/30 px-6 py-5 sm:px-8">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-down">
              {t("zona de peligro")}
            </p>
            <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
              {t("Borrar cuenta")}
            </h2>
            <p className="mt-2 text-[12px] leading-[1.8] text-muted">
              {t(
                "Esta acción es irreversible. Se eliminarán todas las estrategias, versiones, backtests, despliegues, órdenes, eventos, snapshots y propuestas IA asociadas.",
              )}
            </p>
          </header>
          <form
            onSubmit={deleteAccount}
            className="flex flex-col gap-4 px-6 py-6 sm:px-8"
          >
            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t("Confirma tu correo")}
              <input
                type="email"
                name="oryon-confirm-email"
                autoComplete="off"
                value={deleteEmail}
                onChange={(event) => setDeleteEmail(event.target.value)}
                placeholder={user.email}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-down/60 focus:outline-none"
                required
              />
            </label>
            <label className="flex flex-col gap-2 text-[12px] text-muted">
              {t("Contraseña")}
              <PasswordInput
                name="delete-password"
                autoComplete="new-password"
                value={deletePassword}
                onChange={setDeletePassword}
                className="rounded-lg border border-line bg-surface py-2 pl-3 text-[13px] text-ink focus:border-down/60 focus:outline-none"
              />
            </label>
            {deleteError ? (
              <p className="text-[12px] text-down">{deleteError}</p>
            ) : null}
            <button
              type="submit"
              disabled={deleteLoading}
              className="self-start rounded-full bg-down px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-down/90 disabled:opacity-50"
            >
              {deleteLoading ? t("Borrando…") : t("Borrar cuenta definitivamente")}
            </button>
          </form>
        </section>
        </div>
      </div>
    </>
  );
}
