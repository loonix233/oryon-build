"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

type Channel = "email" | "telegram" | "webhook" | "push";

interface Settings {
  emailEnabled: boolean;
  emailTo: string;
  telegramEnabled: boolean;
  telegramChatId: string;
  webhookEnabled: boolean;
  webhookUrl: string;
  hasWebhookSecret: boolean;
  pushEnabled: boolean;
  botStopped: boolean;
  botFailed: boolean;
  dailyLoss: boolean;
  runnerDown: boolean;
  signalExecuted: boolean;
  orderRejected: boolean;
  monitorAlert: boolean;
}

interface View {
  settings: Settings;
  channels: Record<Channel, { configured: boolean; detail: string }>;
  pushPublicKey: string | null;
  pushSubscriptions: number;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

type ToggleKey =
  | "botStopped"
  | "botFailed"
  | "dailyLoss"
  | "runnerDown"
  | "signalExecuted"
  | "orderRejected"
  | "monitorAlert";

const EVENTS: Array<{ key: ToggleKey; label: string; hint: string }> = [
  {
    key: "botStopped",
    label: "Bot detenido",
    hint: "Cuando un despliegue se para, incluida la parada global.",
  },
  {
    key: "botFailed",
    label: "Bot con error",
    hint: "Cuando un despliegue se detiene solo por un fallo.",
  },
  {
    key: "dailyLoss",
    label: "Límite diario",
    hint: "Al alcanzar el límite de pérdida del día o del piloto.",
  },
  {
    key: "runnerDown",
    label: "Runner caído",
    hint: "Si el PC del piloto deja de enviar latidos.",
  },
  {
    key: "signalExecuted",
    label: "Señal ejecutada",
    hint: "Cuando Telegram abre, cierra o modifica una posición.",
  },
  {
    key: "orderRejected",
    label: "Orden rechazada",
    hint: "Si el bróker rechaza una orden o un cierre.",
  },
  {
    key: "monitorAlert",
    label: "Monitor de estrategia",
    hint: "Si una comprobación programada detecta un cambio de régimen o un umbral.",
  },
];

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }
  return outputArray;
}

export function NotificationSettingsPanel() {
  const t = useT();
  const [view, setView] = useState<View | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [busy, setBusy] = useState<"save" | Channel | "push" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [webhookSecret, setWebhookSecret] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications/settings", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as View & { ok?: boolean };
      if (!data.settings) return;
      setView({
        settings: data.settings,
        channels: data.channels,
        pushPublicKey: data.pushPublicKey,
        pushSubscriptions: data.pushSubscriptions,
      });
      setForm(data.settings);
    } catch {
      // Sin conexión, el panel queda vacío.
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/notifications/settings", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as View & { ok?: boolean };
        if (!active || !data.settings) return;
        setView({
          settings: data.settings,
          channels: data.channels,
          pushPublicKey: data.pushPublicKey,
          pushSubscriptions: data.pushSubscriptions,
        });
        setForm(data.settings);
      } catch {
        // Sin conexión, el panel queda vacío.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  function updateToggle(key: ToggleKey, value: boolean) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function save() {
    if (!form || busy) return;
    setBusy("save");
    setFeedback(null);
    try {
      const response = await fetch("/api/notifications/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...(webhookSecret.trim() ? { webhookSecret } : {}),
        }),
      });
      const data = (await response.json()) as View & {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setFeedback({
          kind: "error",
          text: data.error || t("No se pudieron guardar los avisos."),
        });
        return;
      }
      if (data.settings) setView(data);
      setForm(data.settings ?? form);
      setWebhookSecret("");
      setFeedback({ kind: "ok", text: t("Avisos guardados.") });
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red al guardar los avisos.") });
    } finally {
      setBusy(null);
    }
  }

  async function test(channel: Channel) {
    if (busy) return;
    setBusy(channel);
    setFeedback(null);
    try {
      const response = await fetch("/api/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        result?: { ok: boolean; error?: string };
        error?: string;
      };
      if (data.ok && data.result?.ok) {
        setFeedback({ kind: "ok", text: t("Prueba enviada correctamente.") });
      } else {
        setFeedback({
          kind: "error",
          text:
            data.result?.error ||
            data.error ||
            t("No se pudo enviar la prueba."),
        });
      }
    } catch {
      setFeedback({ kind: "error", text: t("Fallo de red al enviar la prueba.") });
    } finally {
      setBusy(null);
    }
  }

  async function enablePush() {
    if (busy || !view) return;
    if (!view.pushPublicKey) {
      setFeedback({
        kind: "error",
        text: t(
          "El servidor no tiene claves Web Push. Define VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY.",
        ),
      });
      return;
    }
    setBusy("push");
    setFeedback(null);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setFeedback({
          kind: "error",
          text: t("Este navegador no soporta notificaciones push."),
        });
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setFeedback({
          kind: "error",
          text: t("El navegador ha bloqueado las notificaciones."),
        });
        return;
      }

      const registration =
        (await navigator.serviceWorker.getRegistration()) ??
        (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(view.pushPublicKey),
        });
      }

      const response = await fetch("/api/notifications/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        setFeedback({
          kind: "error",
          text: t("No se pudo suscribir este navegador."),
        });
        return;
      }
      await load();
      setFeedback({
        kind: "ok",
        text: t("Este navegador recibirá avisos push."),
      });
    } catch {
      setFeedback({
        kind: "error",
        text: t("No se pudo activar Web Push en este navegador."),
      });
    } finally {
      setBusy(null);
    }
  }

  async function disablePush() {
    if (busy) return;
    setBusy("push");
    setFeedback(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/notifications/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      await load();
      setFeedback({ kind: "ok", text: t("Push desactivado en este navegador.") });
    } catch {
      setFeedback({
        kind: "error",
        text: t("No se pudo desactivar Web Push."),
      });
    } finally {
      setBusy(null);
    }
  }

  if (!form || !view) {
    return (
      <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
        <div className="h-5 w-40 animate-pulse rounded bg-surface-2" />
        <div className="mt-4 h-24 animate-pulse rounded bg-surface-2" />
      </section>
    );
  }

  return (
    <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("avisos salientes")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
            {t(
              "Recibe un aviso cuando un bot se pare o falle, se alcance el límite diario, el runner se caiga, se ejecute una señal o el bróker rechace una orden.",
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <ChannelRow
          title="Email"
          enabled={form.emailEnabled}
          onToggle={(value) => update("emailEnabled", value)}
          status={view.channels.email.detail}
          configured={view.channels.email.configured}
          onTest={() => void test("email")}
          testing={busy === "email"}
        >
          <input
            type="email"
            name="oryon-notification-email"
            autoComplete="off"
            value={form.emailTo}
            onChange={(event) => update("emailTo", event.target.value)}
            placeholder={t("Vacío = correo de la cuenta")}
            className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </ChannelRow>

        <ChannelRow
          title="Telegram"
          enabled={form.telegramEnabled}
          onToggle={(value) => update("telegramEnabled", value)}
          status={view.channels.telegram.detail}
          configured={view.channels.telegram.configured}
          onTest={() => void test("telegram")}
          testing={busy === "telegram"}
        >
          <input
            type="text"
            name="oryon-telegram-chat"
            autoComplete="off"
            value={form.telegramChatId}
            onChange={(event) => update("telegramChatId", event.target.value)}
            placeholder={t("ID, @usuario o grupo (-100…)")}
            className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </ChannelRow>

        <ChannelRow
          title="Webhook"
          enabled={form.webhookEnabled}
          onToggle={(value) => update("webhookEnabled", value)}
          status={view.channels.webhook.detail}
          configured={view.channels.webhook.configured}
          onTest={() => void test("webhook")}
          testing={busy === "webhook"}
        >
          <input
            type="url"
            name="oryon-webhook-url"
            autoComplete="off"
            spellCheck={false}
            value={form.webhookUrl}
            onChange={(event) => update("webhookUrl", event.target.value)}
            placeholder="https://tu-servidor/hook"
            className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
          <input
            type="password"
            name="oryon-webhook-secret"
            autoComplete="new-password"
            value={webhookSecret}
            onChange={(event) => setWebhookSecret(event.target.value)}
            placeholder={
              form.hasWebhookSecret
                ? t("Secreto guardado · escribe otro para cambiarlo")
                : t("Secreto opcional para firmar (HMAC)")
            }
            className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </ChannelRow>

        <ChannelRow
          title="Push PWA"
          enabled={form.pushEnabled}
          onToggle={(value) => update("pushEnabled", value)}
          status={view.channels.push.detail}
          configured={view.channels.push.configured}
          onTest={() => void test("push")}
          testing={busy === "push"}
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void enablePush()}
              disabled={busy === "push"}
              className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-[11px] font-medium text-accent transition hover:bg-accent/15 disabled:opacity-50"
            >
              {t("Activar en este navegador")}
            </button>
            {view.pushSubscriptions > 0 && (
              <button
                type="button"
                onClick={() => void disablePush()}
                disabled={busy === "push"}
                className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink disabled:opacity-50"
              >
                {t("Desactivar")}
              </button>
            )}
          </div>
        </ChannelRow>
      </div>

      <div className="mt-5 border-t border-line/70 pt-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
          {t("qué avisos quieres recibir")}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {EVENTS.map((event) => (
            <label
              key={event.key}
              className="flex cursor-pointer items-start gap-2 rounded-lg border border-line/60 bg-paper/50 px-3 py-2"
            >
              <input
                type="checkbox"
                checked={Boolean(form[event.key])}
                onChange={(e) => updateToggle(event.key, e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="block text-[12px] text-ink">{t(event.label)}</span>
                <span className="block text-[10.5px] leading-relaxed text-muted">
                  {t(event.hint)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy === "save"}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy === "save" ? t("Guardando…") : t("Guardar avisos")}
        </button>
        {feedback && (
          <p
            className={`text-[11.5px] leading-relaxed ${
              feedback.kind === "ok" ? "text-up" : "text-down"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
}

function ChannelRow({
  title,
  enabled,
  onToggle,
  status,
  configured,
  onTest,
  testing,
  children,
}: {
  title: string;
  enabled: boolean;
  onToggle: (value: boolean) => void;
  status: string;
  configured: boolean;
  onTest: () => void;
  testing: boolean;
  children: React.ReactNode;
}) {
  const t = useT();

  return (
    <div className="rounded-xl border border-line/70 bg-paper/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onToggle(event.target.checked)}
          />
          {title}
        </label>
        <span
          className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] ${
            configured
              ? "border-up/30 bg-up/5 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {configured ? t("listo") : t("pendiente")}
        </span>
      </div>
      <p className="mt-1.5 truncate text-[10.5px] text-muted" title={status}>
        {status}
      </p>
      <div className="mt-3">{children}</div>
      <button
        type="button"
        onClick={onTest}
        disabled={testing}
        className="mt-3 text-[10.5px] uppercase tracking-[0.12em] text-accent hover:underline disabled:opacity-50"
      >
        {testing ? t("Enviando…") : t("Enviar prueba")}
      </button>
    </div>
  );
}
