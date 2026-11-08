"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";
import { PhoneInput } from "@/components/PhoneInput";
import { useT } from "@/components/I18nProvider";

interface Account {
  status: string;
  phone: string;
  username: string;
  lastError: string;
  lastSeenAt: string | null;
}

interface Sender {
  id: string;
  chatRef: string;
  senderId: string;
  username: string;
  name: string;
  enabled: boolean;
}

interface SignalRow {
  id: string;
  chatTitle: string;
  messageId: string;
  senderName: string;
  text: string;
  hasPhoto: boolean;
  action: string;
  symbol: string;
  side: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  confidence: number;
  status: string;
  reason: string;
  createdAt: string;
}

interface JoinedChat {
  chatId: string;
  title: string;
  kind: "canal" | "grupo";
  username: string;
  enabled: boolean;
}

interface StatusPayload {
  ok: boolean;
  available: boolean;
  connected?: boolean;
  userConnected?: boolean;
  userStatus?: string;
  hasUserSession?: boolean;
  reason?: string;
  retentionDays?: number;
  account: Account | null;
  senders: Sender[];
  signals: SignalRow[];
}

const STATUS_LABEL: Record<string, string> = {
  parsed: "orden leída",
  rejected: "rechazada",
  ignored: "no es orden",
  executed: "ejecutada",
  error: "error",
  received: "recibida",
};

const STATUS_CLASS: Record<string, string> = {
  parsed: "border-accent/40 bg-accent/5 text-accent",
  rejected: "border-down/40 bg-down/5 text-down",
  ignored: "border-line bg-surface-2 text-muted",
  executed: "border-up/40 bg-up/10 text-up",
  error: "border-down/40 bg-down/5 text-down",
  received: "border-line bg-surface-2 text-muted",
};

function money(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("es-ES");
}

export function TelegramPanel() {
  const t = useT();
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Cuenta personal: la que lee los canales privados sin bot administrador.
  const [apiId, setApiId] = useState("");
  const [apiHash, setApiHash] = useState("");
  const [dial, setDial] = useState("34");
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [chats, setChats] = useState<JoinedChat[]>([]);

  const chatsLoaded = useRef(false);
  const caughtUp = useRef(false);

  const loadChats = useCallback(async () => {
    try {
      const response = await fetch("/api/telegram/chats", {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; chats?: JoinedChat[] }
        | null;
      if (response.ok && payload?.ok) setChats(payload.chats ?? []);
      else setChats([]);
    } catch {
      setChats([]);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/telegram/status", {
        cache: "no-store",
      });
      const payload = (await response.json()) as StatusPayload;
      if (!payload.ok) throw new Error("No se pudo leer el estado.");
      setData(payload);
      setError("");
      // La lista de chats se pide al conectar (o al pulsar «Leer ahora»), no
      // en cada refresco del estado.
      if (payload.userConnected) {
        if (!chatsLoaded.current) {
          chatsLoaded.current = true;
          await loadChats();
        }
      } else {
        chatsLoaded.current = false;
        setChats([]);
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo leer el estado de Telegram.",
      );
    } finally {
      setLoading(false);
    }
  }, [loadChats]);

  useEffect(() => {
    const kick = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 15_000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [load]);

  const request = async (
    path: string,
    body?: unknown,
    method = "POST",
  ): Promise<Record<string, unknown>> => {
    const response = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload = (await response.json().catch(() => null)) as
      | Record<string, unknown>
      | null;
    if (!response.ok || !payload?.ok) {
      throw new Error(
        typeof payload?.error === "string"
          ? payload.error
          : "No se pudo completar la operación.",
      );
    }
    return payload;
  };

  // Al abrir el panel, recupera lo publicado mientras estaba cerrado. El aviso
  // en vivo es la vía principal; esto cubre cortes de red o suspensión del PC.
  useEffect(() => {
    if (!data?.userConnected) {
      caughtUp.current = false;
      return;
    }
    if (caughtUp.current) return;
    caughtUp.current = true;

    const timer = setTimeout(() => {
      void (async () => {
        await fetch("/api/telegram/chats/sync", { method: "POST" }).catch(
          () => null,
        );
        await load();
        await loadChats();
      })();
    }, 1_000);

    return () => clearTimeout(timer);
  }, [data?.userConnected, load, loadChats]);

  const startLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/login/start", {
        apiId: Number(apiId),
        apiHash,
        phone: `+${dial}${number.replace(/\D/g, "")}`,
      });
      setNotice(t("Código enviado. Míralo en tu app de Telegram."));
      await load();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = await request("/api/telegram/login/code", { code });
      setNotice(
        payload.needPassword
          ? "La cuenta tiene verificación en dos pasos."
          : "Cuenta conectada. Ya se leen tus canales privados.",
      );
      setCode("");
      await load();
    } catch (codeError) {
      setError(codeError instanceof Error ? codeError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const sendPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/api/telegram/login/password", { password });
      setNotice(t("Cuenta conectada. Ya se leen tus canales privados."));
      setPassword("");
      await load();
    } catch (passwordError) {
      setError(
        passwordError instanceof Error ? passwordError.message : "Error.",
      );
    } finally {
      setBusy(false);
    }
  };

  const resumeSession = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/resume");
      setNotice(t("Sesión retomada. Ya se leen tus canales privados."));
      await load();
      await loadChats();
    } catch (resumeError) {
      setError(resumeError instanceof Error ? resumeError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const logoutAccount = async () => {
    if (
      !window.confirm(
        "¿Desconectar Telegram en este PC? Se cerrará la cuenta personal.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/logout");
      setNotice(t("Telegram desconectado."));
      setChats([]);
      await load();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const syncChats = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = await request("/api/telegram/chats/sync");
      const saved = Number(payload.saved ?? 0);
      setNotice(
        saved > 0
          ? `${t("Leídos")} ${saved} ${t("mensajes nuevos de tus chats privados.")}`
          : "No hay mensajes nuevos en tus chats privados.",
      );
      await load();
      await loadChats();
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const toggleChat = async (chat: JoinedChat) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/chats", {
        chatId: chat.chatId,
        title: chat.title,
        kind: chat.kind,
        username: chat.username,
        enabled: !chat.enabled,
      });
      setNotice(
        chat.enabled
          ? `Silenciado ${chat.title}.`
          : `Leyendo ${chat.title}.`,
      );
      await loadChats();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const removeSignal = async (id: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(`/api/telegram/signals/${id}`, undefined, "DELETE");
      await load();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const clearSignals = async () => {
    if (!window.confirm("¿Vaciar la bandeja de mensajes?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/signals", undefined, "DELETE");
      setNotice(t("Bandeja vaciada."));
      await load();
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const changeRetention = async (days: number) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/settings", { signalRetentionDays: days });
      setNotice(
        days === 0
          ? "Los mensajes ya no se borrarán solos."
          : `${t("Los mensajes se borrarán a los")} ${days} ${days === 1 ? t("día") : t("días")}.`,
      );
      await load();
    } catch (retentionError) {
      setError(
        retentionError instanceof Error ? retentionError.message : "Error.",
      );
    } finally {
      setBusy(false);
    }
  };

  const account = data?.account ?? null;
  const userConnected = Boolean(data?.userConnected);
  const userStatus = data?.userStatus ?? "disconnected";

  return (
    <section className="card-shadow-sm mb-8 rounded-xl border border-line bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            {t("señales de telegram")}
            <FieldHelp
              text={t("Oryon lee los mensajes de los canales y personas que tú elijas y los convierte en órdenes. En esta fase solo las apunta en la bandeja: no envía nada al bróker hasta que lo actives.")}
              label={t("Cómo funciona")}
            />
          </span>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            {t("Copia lo que publica tu trader")}
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-muted">
            {t("Con tu propia cuenta de Telegram, Oryon lee los canales y grupos privados donde ya eres miembro. No hay que añadir ningún bot ni hacerlo administrador.")}
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            userConnected
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {userConnected
            ? `${t("leyendo")}${account?.username ? ` · @${account.username}` : ""}`
            : t("sin conectar")}
        </span>
      </header>

      {loading ? (
        <p className="py-8 text-center text-[12px] text-muted">{t("Cargando…")}</p>
      ) : !data?.available ? (
        <div className="mt-4 rounded-lg border border-line bg-surface-2/50 px-4 py-3 text-[12px] leading-[1.7] text-muted">
          {data?.reason ??
            t(
              "La conexión de Telegram se hace en la app de escritorio, junto a MetaTrader.",
            )}
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-6">
          {userConnected ? (
            <div className="rounded-lg border border-up/40 bg-up/[0.04] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-up">
                    {t("cuenta personal · leyendo canales privados")}
                  </p>
                  <p className="mt-1 font-mono text-[12px] text-ink">
                    {account?.username ? `@${account.username}` : t("cuenta conectada")}
                    {account?.phone ? ` · ${account.phone}` : ""}
                  </p>
                  <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">
                    {t("Leo los canales privados donde ya estás, sin meter ningún bot ni hacerlo administrador. Cada mensaje se procesa una sola vez aunque llegue repetido.")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void syncChats()}
                    disabled={busy}
                    className="rounded-full border border-accent/40 px-4 py-1.5 text-[11px] text-accent transition hover:bg-accent/10 disabled:opacity-50"
                  >
                    {busy ? t("Leyendo…") : t("Leer ahora")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void logoutAccount()}
                    disabled={busy}
                    className="rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                  >
                    {t("Desconectar")}
                  </button>
                </div>
              </div>
              {account?.lastError ? (
                <p className="mt-2 text-[11px] text-down">{account.lastError}</p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-lg border border-accent/40 bg-accent/[0.04] px-4 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                {t("leer canales privados · sin bot administrador")}
              </p>
              <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-ink">
                {t("Entra con tu cuenta de Telegram. Oryon recibe los mensajes de los canales privados a los que ya estás suscrito; ningún bot tiene que estar dentro ni ser administrador.")}
              </p>

              {data?.hasUserSession ? (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => void resumeSession()}
                    disabled={busy}
                    className="rounded-full border border-accent/40 px-4 py-1.5 text-[11px] text-accent transition hover:bg-accent/10 disabled:opacity-50"
                  >
                    {t("Reconectar sesión guardada en este PC")}
                  </button>
                </div>
              ) : null}

              {userStatus === "code" ? (
                <form
                  onSubmit={sendCode}
                  className="mt-4 flex flex-wrap items-end gap-2"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("código de Telegram")}
                    </span>
                    <input
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      className="field w-40 font-mono tracking-[0.2em]"
                      autoComplete="one-time-code"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy || code.length < 4}
                    className="rounded-full bg-accent px-5 py-2 text-[12px] text-paper transition hover:bg-accent/90 disabled:opacity-40"
                  >
                    {busy ? t("Comprobando…") : t("Confirmar código")}
                  </button>
                </form>
              ) : userStatus === "password" ? (
                <form
                  onSubmit={sendPassword}
                  className="mt-4 flex flex-wrap items-end gap-2"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("contraseña de dos pasos")}
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="field w-56"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !password}
                    className="rounded-full bg-accent px-5 py-2 text-[12px] text-paper transition hover:bg-accent/90 disabled:opacity-40"
                  >
                    {busy ? t("Comprobando…") : t("Conectar")}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={startLogin}
                  className="mt-4 grid gap-3 sm:grid-cols-3"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("api_id")}
                    </span>
                    <input
                      value={apiId}
                      onChange={(event) => setApiId(event.target.value)}
                      inputMode="numeric"
                      className="field font-mono"
                      placeholder={t("12345678")}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("api_hash")}
                    </span>
                    <input
                      value={apiHash}
                      onChange={(event) => setApiHash(event.target.value)}
                      className="field font-mono"
                      placeholder={t("0123456789abcdef…")}
                    />
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      {t("teléfono")}
                    </span>
                    <PhoneInput
                      dial={dial}
                      number={number}
                      onDialChange={setDial}
                      onNumberChange={setNumber}
                      disabled={busy}
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted sm:col-span-3">
                    {t("Se obtienen en")}{" "}
                    <a
                      href="https://my.telegram.org"
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      {t("my.telegram.org")}
                    </a>{" "}
                    {t("→ API development tools. La sesión se guarda solo en este PC, nunca en la web.")}
                  </p>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={
                        busy ||
                        !apiId ||
                        !apiHash ||
                        number.replace(/\D/g, "").length < 6
                      }
                      className="rounded-full bg-accent px-5 py-2 text-[12px] text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busy ? t("Enviando…") : t("Enviar código")}
                    </button>
                  </div>
                </form>
              )}

              {userStatus === "error" && account?.lastError ? (
                <p className="mt-3 text-[11px] text-down">{account.lastError}</p>
              ) : null}
            </div>
          )}

          {userConnected && chats.length > 0 ? (
            <details className="group rounded-lg border border-line bg-surface-2/30">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  {t("canales y grupos privados")}
                  <span className="rounded-full border border-line bg-surface px-1.5 py-0.5 text-[9px] text-muted/80">
                    {chats.length}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="text-[10px] text-muted transition group-open:rotate-180"
                >
                  ▾
                </span>
              </summary>
              <div className="border-t border-line/70 px-4 py-3">
                <p className="text-[11px] leading-relaxed text-muted">
                  {t("Los canales y grupos donde ya estás se leen solos. Silencia los que no quieras copiar; el resto se ignora.")}
                </p>
                <div className="mt-3 flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                  {chats.map((chat) => (
                    <div
                      key={chat.chatId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-ink">
                          {t(chat.title)}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-muted">
                          {chat.kind}
                          {chat.username ? ` · @${chat.username}` : ""}{" "}
                          {t("· id")} {chat.chatId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleChat(chat)}
                        disabled={busy}
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] transition disabled:opacity-40 ${
                          chat.enabled
                            ? "border-up/40 bg-up/10 text-up hover:bg-up/15"
                            : "border-line text-muted hover:border-accent/40 hover:text-accent"
                        }`}
                      >
                        {chat.enabled ? t("silenciar") : t("activar")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          ) : null}

          <details className="group rounded-lg border border-line bg-surface-2/20">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5">
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                {t("bandeja · últimos mensajes")}
                <span className="rounded-full border border-line bg-surface px-1.5 py-0.5 text-[9px] text-muted/80">
                  {(data?.signals ?? []).length}
                </span>
              </span>
              <span
                aria-hidden
                className="text-[10px] text-muted transition group-open:rotate-180"
              >
                ▾
              </span>
            </summary>

            <div className="border-t border-line/70 px-3 py-3">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <label className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  {t("borrar tras")}
                  <select
                    value={data?.retentionDays ?? 0}
                    onChange={(event) =>
                      void changeRetention(Number(event.target.value))
                    }
                    disabled={busy}
                    className="rounded-full border border-line bg-surface-2 px-2 py-1 font-mono text-[10px] text-ink outline-none disabled:opacity-50"
                  >
                    <option value={0}>{t("nunca")}</option>
                    <option value={1}>{t("1 día")}</option>
                    <option value={7}>{t("7 días")}</option>
                    <option value={30}>{t("30 días")}</option>
                  </select>
                </label>
                {(data?.signals ?? []).length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void clearSignals()}
                    disabled={busy}
                    className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                  >
                    {t("Limpiar bandeja")}
                  </button>
                ) : null}
              </div>
            {(data?.signals ?? []).length === 0 ? (
              <p className="mt-2 text-[11.5px] text-muted">
                {t("Aún no ha llegado nada. En cuanto el trader escriba, aparecerá aquí con lo que Oryon entendió y el motivo si se descartó.")}
              </p>
            ) : (
              <div className="mt-2 max-h-80 overflow-auto rounded-lg border border-line">
                <table className="w-full text-left text-[11.5px]">
                  <thead className="sticky top-0 z-10 bg-surface-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                    <tr>
                      <th className="px-3 py-2">{t("hora")}</th>
                      <th className="px-3 py-2">{t("remitente")}</th>
                      <th className="px-3 py-2">{t("lectura")}</th>
                      <th className="px-3 py-2">{t("estado")}</th>
                      <th className="px-2 py-2">
                        <span className="sr-only">{t("eliminar")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.signals.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-line/60 align-top"
                      >
                        <td className="px-3 py-2 font-mono text-[10px] text-muted">
                          {new Date(row.createdAt).toLocaleTimeString("es-ES", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-3 py-2">
                          <p className="text-ink">{row.senderName || "—"}</p>
                          <p className="max-w-[220px] truncate font-mono text-[9.5px] text-muted">
                            {row.hasPhoto ? `${t("foto")} · ` : ""}
                            {row.text || t("sin texto")}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          {row.action === "open" ? (
                            <span className="font-mono text-[10.5px] text-ink">
                              {row.side === "buy" ? "compra" : "venta"}{" "}
                              {row.symbol} {t("· SL")} {money(row.sl)} {t("· TP")}{" "}
                              {money(row.tp)}
                            </span>
                          ) : row.action === "close" ? (
                            <span className="font-mono text-[10.5px]">
                              {t("cerrar")} {row.symbol || t("todo")}
                            </span>
                          ) : row.action === "modify" ? (
                            <span className="font-mono text-[10.5px]">
                              {t("ajustar")} {row.symbol || t("posición")}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                          <p className="max-w-[280px] text-[10.5px] text-muted">
                            {row.reason}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] ${
                              STATUS_CLASS[row.status] ?? STATUS_CLASS.received
                            }`}
                          >
                            {t(STATUS_LABEL[row.status] ?? row.status)}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void removeSignal(row.id)}
                            disabled={busy}
                            title={t("Eliminar este mensaje")}
                            aria-label={t("Eliminar este mensaje")}
                            className="rounded-full border border-transparent px-1.5 py-0.5 text-[15px] leading-none text-muted transition hover:border-down/40 hover:bg-down/5 hover:text-down disabled:opacity-40"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          </details>

          {error ? (
            <p className="rounded-md border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] text-down">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-[11.5px] text-accent">
              {notice}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
