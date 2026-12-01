"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";
import { formatDateTime, formatNumber } from "@/lib/format";

interface BackupInfo {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

export function DesktopPanel() {
  const t = useT();
  const [available] = useState(
    () => typeof window !== "undefined" && Boolean(window.oryonDesktop),
  );
  const [settings, setSettings] = useState<OryonDesktopSettings | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [currentSizeBytes, setCurrentSizeBytes] = useState(0);
  const [loading, setLoading] = useState(
    () => typeof window !== "undefined" && Boolean(window.oryonDesktop),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [updateState, setUpdateState] =
    useState<OryonDesktopUpdateState | null>(null);

  const loadBackups = useCallback(async () => {
    try {
      const response = await fetch("/api/desktop/backup", { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            backups?: BackupInfo[];
            currentSizeBytes?: number;
            error?: string;
          }
        | null;
      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudieron leer las copias."),
        });
        return;
      }
      setBackups(payload.backups ?? []);
      setCurrentSizeBytes(payload.currentSizeBytes ?? 0);
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red al leer las copias.") });
    }
  }, [t]);

  useEffect(() => {
    const desktop = typeof window !== "undefined" ? window.oryonDesktop : null;
    if (!desktop) return;
    void (async () => {
      try {
        setSettings(await desktop.getSettings());
      } catch {
        setFeedback({
          kind: "error",
          text: t("No se pudieron leer los ajustes de escritorio."),
        });
      } finally {
        setLoading(false);
      }
      await loadBackups();
    })();
  }, [loadBackups, t]);

  // Estado de actualizaciones: se pinta al instante y luego escucha los
  // cambios que emite Electron (comprobando, descargando, lista…).
  useEffect(() => {
    const updates = window.oryonDesktop?.updates;
    if (!updates) return;
    let alive = true;
    updates
      .getState()
      .then((state) => {
        if (alive) setUpdateState(state);
      })
      .catch(() => {
        // Sin estado se muestra el bloque en blanco; no es un error visible.
      });
    const off = updates.onStatus((state) => setUpdateState(state));
    return () => {
      alive = false;
      off();
    };
  }, []);

  async function checkUpdates() {
    const updates = window.oryonDesktop?.updates;
    if (!updates) return;
    setBusy("update");
    try {
      setUpdateState(await updates.check());
    } catch {
      setFeedback({
        kind: "error",
        text: t("No se pudo comprobar la actualización."),
      });
    } finally {
      setBusy(null);
    }
  }

  async function toggle(key: keyof OryonDesktopSettings) {
    if (!settings || !window.oryonDesktop) return;
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    setBusy(key);
    try {
      setSettings(await window.oryonDesktop.setSettings({ [key]: next[key] }));
      setFeedback({
        kind: "ok",
        text: t("Ajuste de escritorio guardado."),
      });
    } catch {
      setSettings(settings);
      setFeedback({
        kind: "error",
        text: t("No se pudo guardar el ajuste."),
      });
    } finally {
      setBusy(null);
    }
  }

  async function createBackup() {
    setBusy("create");
    setFeedback(null);
    try {
      const response = await fetch("/api/desktop/backup", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; backup?: BackupInfo; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo crear la copia."),
        });
        return;
      }
      setFeedback({
        kind: "ok",
        text: t("Copia creada con VACUUM INTO."),
      });
      await loadBackups();
      if (payload.backup) {
        void window.oryonDesktop?.notify({
          title: "Copia de seguridad creada",
          body: payload.backup.name,
        });
      }
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red al crear la copia.") });
    } finally {
      setBusy(null);
    }
  }

  async function removeBackup(name: string) {
    if (!window.confirm(t("¿Eliminar esta copia de seguridad?"))) return;
    setBusy(`delete:${name}`);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/desktop/backup?name=${encodeURIComponent(name)}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo eliminar la copia."),
        });
        return;
      }
      await loadBackups();
    } finally {
      setBusy(null);
    }
  }

  async function restoreBackup(name: string) {
    if (!window.oryonDesktop) return;
    if (
      !window.confirm(
        t(
          "Se cerrará Oryon, se guardará una copia de emergencia y se reiniciará con esta base. ¿Continuar?",
        ),
      )
    ) {
      return;
    }
    setBusy(`restore:${name}`);
    setFeedback(null);
    try {
      const result = await window.oryonDesktop.restoreBackup(name);
      if (result.cancelled) {
        setBusy(null);
        return;
      }
      if (!result.ok) {
        setFeedback({
          kind: "error",
          text: result.error ?? t("No se pudo restaurar la copia."),
        });
        setBusy(null);
        return;
      }
      setFeedback({
        kind: "ok",
        text: t("Restaurando y reiniciando Oryon…"),
      });
    } catch {
      setFeedback({
        kind: "error",
        text: t("No se pudo restaurar la copia."),
      });
      setBusy(null);
    }
  }

  if (!available) return null;

  const updateStatus = updateState?.status ?? "idle";
  const hasNewerVersion = Boolean(
    updateState?.latestVersion &&
      updateState.latestVersion !== updateState.currentVersion,
  );
  const statusMessage =
    updateStatus === "checking"
      ? t("Comprobando…")
      : updateStatus === "downloading"
        ? `${t("Descargando la actualización…")} ${updateState?.percent ?? 0}%`
        : updateStatus === "ready"
          ? t("Lista para instalar.")
          : updateStatus === "current"
            ? t("Estás al día.")
            : updateStatus === "error"
              ? t("No se pudo comprobar la actualización.")
              : updateStatus === "unsupported"
                ? t(
                    "La actualización automática solo está disponible en la app instalada de Windows.",
                  )
                : hasNewerVersion
                  ? t("Hay una versión nueva disponible.")
                  : "";

  return (
    <section className="mt-6 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {t("app de escritorio")}
          </p>
          <h2 className="mt-2 font-display text-[24px] leading-tight text-ink">
            {t("Arranque, bandeja y copias")}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-muted">
            {t(
              "Ajustes que solo existen en la app de Windows. Las copias se guardan en la carpeta de datos de Oryon y se crean sin parar el servidor.",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void window.oryonDesktop?.openDataDir()}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {t("Abrir carpeta de datos")}
        </button>
      </div>

      {loading || !settings ? (
        <div className="mt-4 h-24 animate-pulse rounded-lg border border-line bg-surface-2/60" />
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Toggle
            label={t("Arrancar con Windows")}
            hint={t("Se abre al iniciar sesión.")}
            checked={settings.launchAtLogin}
            disabled={busy !== null}
            onChange={() => void toggle("launchAtLogin")}
          />
          <Toggle
            label={t("Entrar automáticamente al abrir")}
            hint={t(
              "Si lo desactivas, Oryon pedirá la contraseña al arrancar.",
            )}
            checked={settings.autoLogin}
            disabled={busy !== null}
            onChange={() => void toggle("autoLogin")}
          />
          <Toggle
            label={t("Cerrar a la bandeja")}
            hint={t("Al cerrar la ventana, Oryon sigue en la bandeja.")}
            checked={settings.closeToTray}
            disabled={busy !== null}
            onChange={() => void toggle("closeToTray")}
          />
          <Toggle
            label={t("Notificaciones nativas")}
            hint={t("Avisos de actualización y monitor en Windows.")}
            checked={settings.nativeNotifications}
            disabled={busy !== null}
            onChange={() => void toggle("nativeNotifications")}
          />
          <Toggle
            label={t("Informes de fallos locales")}
            hint={t("Se guardan en la carpeta crashes.")}
            checked={settings.crashReports}
            disabled={busy !== null}
            onChange={() => void toggle("crashReports")}
          />
          <Toggle
            label={t("Enviar fallos automáticamente")}
            hint={t(
              "Solo se envía si el operador configuró un endpoint/DSN de Sentry.",
            )}
            checked={settings.remoteCrashReports}
            disabled={busy !== null}
            onChange={() => void toggle("remoteCrashReports")}
          />
        </div>
      )}

      <div className="mt-5 border-t border-line/70 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              {t("Copias de seguridad SQLite")}
            </h3>
            <p className="mt-1 text-[10.5px] text-muted/70">
              {t("Base actual")}: {formatNumber(currentSizeBytes / (1024 * 1024), 2)} MB
              {" · "}
              {backups.length} {t("copias")}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void createBackup()}
              disabled={busy !== null}
              className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {busy === "create" ? t("Creando…") : t("Crear copia ahora")}
            </button>
            <button
              type="button"
              onClick={() => void window.oryonDesktop?.openLogs()}
              className="rounded-full border border-line px-4 py-2 text-[11px] text-muted transition hover:text-accent"
            >
              {t("Ver registro")}
            </button>
          </div>
        </div>

        {backups.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-line px-4 py-5 text-center text-[11.5px] text-muted">
            {t("Todavía no hay copias. Crea una antes de tocar la base.")}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[11px]">
              <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th className="px-3 py-2 font-normal">{t("Copia")}</th>
                  <th className="px-3 py-2 font-normal">{t("Fecha")}</th>
                  <th className="px-3 py-2 text-right font-normal">{t("Tamaño")}</th>
                  <th className="px-3 py-2 text-right font-normal">{t("Acciones")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 font-mono">
                {backups.map((backup) => (
                  <tr key={backup.name}>
                    <td className="px-3 py-2 text-ink/85">
                      {backup.name.replace("oryon-backup-", "")}
                    </td>
                    <td className="px-3 py-2 text-muted">
                      {formatDateTime(new Date(backup.createdAt))}
                    </td>
                    <td className="px-3 py-2 text-right text-muted">
                      {formatNumber(backup.sizeBytes / (1024 * 1024), 2)} MB
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        <a
                          href={`/api/desktop/backup?download=${encodeURIComponent(backup.name)}`}
                          className="text-accent hover:underline"
                        >
                          {t("Descargar")}
                        </a>
                        <button
                          type="button"
                          onClick={() => void restoreBackup(backup.name)}
                          disabled={busy !== null}
                          className="text-muted transition hover:text-accent disabled:opacity-50"
                        >
                          {busy === `restore:${backup.name}`
                            ? t("Restaurando…")
                            : t("Restaurar")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeBackup(backup.name)}
                          disabled={busy !== null}
                          className="text-muted/60 transition hover:text-down disabled:opacity-50"
                        >
                          {t("Eliminar")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-line/70 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              {t("Actualizaciones")}
            </h3>
            <p className="mt-1 text-[10.5px] text-muted/70">
              {t("Versión instalada")}: v
              {updateState?.currentVersion ?? "—"}
              {hasNewerVersion && updateState?.latestVersion
                ? ` · ${t("Última disponible")}: v${updateState.latestVersion}`
                : ""}
            </p>
          </div>
          <div className="flex gap-2">
            {updateStatus === "ready" ? (
              <button
                type="button"
                onClick={() => void window.oryonDesktop?.updates.install()}
                className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Reiniciar e instalar")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void checkUpdates()}
                disabled={
                  busy !== null ||
                  updateStatus === "checking" ||
                  updateStatus === "downloading"
                }
                className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
              >
                {updateStatus === "checking"
                  ? t("Comprobando…")
                  : updateStatus === "error"
                    ? t("Reintentar")
                    : t("Buscar actualizaciones")}
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <p
            className={`mt-2 text-[11px] leading-relaxed ${
              updateStatus === "error" ? "text-down" : "text-muted"
            }`}
          >
            {statusMessage}
          </p>
        )}

        {updateStatus === "downloading" && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${updateState?.percent ?? 0}%` }}
            />
          </div>
        )}

        {updateStatus === "ready" && (
          <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
            {t("Se instalará al cerrar la app.")}
          </p>
        )}
      </div>

      <p className="mt-4 border-t border-line/70 pt-3 text-[10px] leading-relaxed text-muted/60">
        {t(
          "Los informes de fallos del proceso Electron se guardan en la carpeta crashes. El envío remoto de minidumps solo se activa si el operador define ORYON_CRASH_SUBMIT_URL.",
        )}
      </p>

      {feedback && (
        <p
          className={`mt-3 text-[11.5px] leading-relaxed ${
            feedback.kind === "ok" ? "text-up" : "text-down"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line/70 bg-surface-2/40 p-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-0.5"
      />
      <span>
        <span className="block text-[11.5px] font-medium text-ink/85">{label}</span>
        <span className="mt-0.5 block text-[10px] leading-relaxed text-muted/70">
          {hint}
        </span>
      </span>
    </label>
  );
}
