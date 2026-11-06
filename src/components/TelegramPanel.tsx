"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";
import { PhoneInput } from "@/components/PhoneInput";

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

interface BotChat {
  id: string;
  title: string;
  type: string;
}

interface BotSender {
  id: string;
  name: string;
  username: string;
  chatId: string;
  chatTitle: string;
}

interface BotState {
  active: boolean;
  username: string;
  canReadAll: boolean;
  lastError: string;
  chats: BotChat[];
  senders: BotSender[];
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
  mode?: "user" | "bot";
  retentionDays?: number;
  bot?: BotState | null;
  account: Account | null;
  senders: Sender[];
  signals: SignalRow[];
}

interface ParsedPreview {
  action: string;
  symbol: string;
  side: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  confidence: number;
  reason: string;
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

  // Bot propio: opcional.
  const [token, setToken] = useState("");

  const [busy, setBusy] = useState(false);
  const [chats, setChats] = useState<JoinedChat[]>([]);

  const [probe, setProbe] = useState("");
  const probeRef = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<{
    source: string;
    parsed: ParsedPreview;
    note?: string;
  } | null>(null);

  const chatsLoaded = useRef(false);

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

  // La caja de prueba crece sola al escribir, sin tirador para redimensionar.
  useEffect(() => {
    const element = probeRef.current;
    if (!element) return;

    element.style.height = "auto";
    const max = 260;
    const next = Math.min(element.scrollHeight, max);
    element.style.height = `${next}px`;
    element.style.overflowY = element.scrollHeight > max ? "auto" : "hidden";
  }, [probe]);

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
      setNotice("Código enviado. Míralo en tu app de Telegram.");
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
      setNotice("Cuenta conectada. Ya se leen tus canales privados.");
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
      setNotice("Sesión retomada. Ya se leen tus canales privados.");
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
        "¿Desconectar Telegram en este PC? Se cerrará la cuenta personal y el bot.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/logout");
      setNotice("Telegram desconectado.");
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
          ? `Leídos ${saved} mensajes nuevos de tus chats privados.`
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

  const connectBot = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = await request("/api/telegram/bot", { token });
      const bot = payload.bot as
        | { username?: string; canReadAll?: boolean }
        | undefined;
      setNotice(
        bot?.canReadAll === false
          ? `Bot @${bot.username ?? ""} conectado. Para grupos, activa «Group Privacy» en @BotFather.`
          : `Bot @${bot?.username ?? ""} conectado. La cuenta personal sigue leyendo los canales privados.`,
      );
      setToken("");
      await load();
    } catch (botError) {
      setError(botError instanceof Error ? botError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const disconnectBot = async () => {
    if (
      !window.confirm(
        "¿Desconectar solo el bot? La cuenta personal seguirá leyendo tus canales privados.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/bot", undefined, "DELETE");
      setNotice("Bot desconectado. La cuenta personal sigue activa.");
      await load();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const allowDetected = async (item: BotSender) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/senders", {
        senderId: item.id,
        name: item.name,
        username: item.username,
        chatRef: item.chatId,
      });
      setNotice(`${item.name || item.username || item.id} añadido a la lista.`);
      await load();
    } catch (allowError) {
      setError(allowError instanceof Error ? allowError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const allowChat = async (item: BotChat) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/senders", {
        chatOnly: true,
        chatRef: item.id,
      });
      setNotice(`Leyendo todo lo que se publique en ${item.title}.`);
      await load();
    } catch (allowError) {
      setError(allowError instanceof Error ? allowError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const removeSender = async (id: string) => {
    setBusy(true);
    try {
      await request(`/api/telegram/senders/${id}`, undefined, "DELETE");
      await load();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Error.");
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
      setNotice("Bandeja vaciada.");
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
          : `Los mensajes se borrarán a los ${days} ${days === 1 ? "día" : "días"}.`,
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

  const testMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const payload = (await request("/api/telegram/preview", {
        text: probe,
      })) as unknown as {
        source: string;
        parsed: ParsedPreview;
        note?: string;
      };
      setPreview(payload);
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const account = data?.account ?? null;
  const bot = data?.bot ?? null;
  const userConnected = Boolean(data?.userConnected);
  const botActive = Boolean(bot?.active);
  const connected = Boolean(data?.connected);
  const userStatus = data?.userStatus ?? "disconnected";
  const savedSenders = data?.senders ?? [];
  const detected = (bot?.senders ?? []).filter(
    (item) =>
      !savedSenders.some(
        (saved) => saved.senderId === item.id && saved.chatRef === item.chatId,
      ),
  );

  return (
    <section className="card-shadow-sm mb-8 rounded-xl border border-line bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            señales de telegram
            <FieldHelp
              text="Oryon lee los mensajes de los canales y personas que tú elijas y los convierte en órdenes. En esta fase solo las apunta en la bandeja: no envía nada al bróker hasta que lo actives."
              label="Cómo funciona"
            />
          </span>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            Copia lo que publica tu trader
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-muted">
            Con tu propia cuenta de Telegram, Oryon lee los canales y grupos
            privados donde ya eres miembro. No hay que añadir ningún bot ni
            hacerlo administrador. El bot es opcional.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            connected
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {userConnected
            ? `leyendo${account?.username ? ` · @${account.username}` : ""}`
            : botActive
              ? `bot conectado${bot?.username ? ` · @${bot.username}` : ""}`
              : "sin conectar"}
        </span>
      </header>

      {loading ? (
        <p className="py-8 text-center text-[12px] text-muted">Cargando…</p>
      ) : !data?.available ? (
        <div className="mt-4 rounded-lg border border-line bg-surface-2/50 px-4 py-3 text-[12px] leading-[1.7] text-muted">
          {data?.reason ??
            "La conexión de Telegram se hace en la app de escritorio, junto a MetaTrader."}
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-6">
          {userConnected ? (
            <div className="rounded-lg border border-up/40 bg-up/[0.04] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-up">
                    cuenta personal · leyendo canales privados
                  </p>
                  <p className="mt-1 font-mono text-[12px] text-ink">
                    {account?.username ? `@${account.username}` : "cuenta conectada"}
                    {account?.phone ? ` · ${account.phone}` : ""}
                  </p>
                  <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">
                    Leo los canales privados donde ya estás, sin meter ningún bot
                    ni hacerlo administrador. Si un mensaje llega también por el
                    bot, se descarta una sola vez.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void syncChats()}
                    disabled={busy}
                    className="rounded-full border border-accent/40 px-4 py-1.5 text-[11px] text-accent transition hover:bg-accent/10 disabled:opacity-50"
                  >
                    {busy ? "Leyendo…" : "Leer ahora"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void logoutAccount()}
                    disabled={busy}
                    className="rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                  >
                    Desconectar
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
                leer canales privados · sin bot administrador
              </p>
              <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-ink">
                Entra con tu cuenta de Telegram. Oryon recibe los mensajes de los
                canales privados a los que ya estás suscrito; ningún bot tiene que
                estar dentro ni ser administrador.
              </p>

              {data?.hasUserSession ? (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => void resumeSession()}
                    disabled={busy}
                    className="rounded-full border border-accent/40 px-4 py-1.5 text-[11px] text-accent transition hover:bg-accent/10 disabled:opacity-50"
                  >
                    Reconectar sesión guardada en este PC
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
                      código de Telegram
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
                    {busy ? "Comprobando…" : "Confirmar código"}
                  </button>
                </form>
              ) : userStatus === "password" ? (
                <form
                  onSubmit={sendPassword}
                  className="mt-4 flex flex-wrap items-end gap-2"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      contraseña de dos pasos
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
                    {busy ? "Comprobando…" : "Conectar"}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={startLogin}
                  className="mt-4 grid gap-3 sm:grid-cols-3"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      api_id
                    </span>
                    <input
                      value={apiId}
                      onChange={(event) => setApiId(event.target.value)}
                      inputMode="numeric"
                      className="field font-mono"
                      placeholder="12345678"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      api_hash
                    </span>
                    <input
                      value={apiHash}
                      onChange={(event) => setApiHash(event.target.value)}
                      className="field font-mono"
                      placeholder="0123456789abcdef…"
                    />
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                      teléfono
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
                    Se obtienen en{" "}
                    <a
                      href="https://my.telegram.org"
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      my.telegram.org
                    </a>{" "}
                    → API development tools. La sesión se guarda solo en este PC,
                    nunca en la web.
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
                      {busy ? "Enviando…" : "Enviar código"}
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
            <div className="rounded-lg border border-line bg-surface-2/30 px-4 py-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                canales y grupos privados
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Los canales privados se leen solos. Activa también los grupos que
                quieras copiar; el resto se ignora.
              </p>
              <div className="mt-3 flex flex-col gap-1.5">
                {chats.map((chat) => (
                  <div
                    key={chat.chatId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12px] text-ink">
                        {chat.title}
                      </p>
                      <p className="truncate font-mono text-[9.5px] text-muted">
                        {chat.kind}
                        {chat.username ? ` · @${chat.username}` : ""} · id{" "}
                        {chat.chatId}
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
                      {chat.enabled ? "leyendo" : "activar"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-lg border border-line bg-surface-2/30 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  bot propio · opcional
                </p>
                <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">
                  Solo hace falta si quieres leer chats donde tú no estás. Para
                  tus canales privados no se necesita: los lee tu cuenta.
                </p>
              </div>
              {botActive ? (
                <span className="rounded-full border border-up/40 bg-up/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-up">
                  @{bot?.username || "bot"}
                </span>
              ) : null}
            </div>

            {botActive ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2">
                <div>
                  <p className="font-mono text-[11px] text-ink">
                    @{bot?.username || "—"}
                  </p>
                  <p className="text-[10.5px] text-muted">
                    {bot?.canReadAll
                      ? "lee todos los mensajes de los grupos donde está"
                      : "solo mensajes directos y canales; en grupos, solo los que empiezan por /"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void disconnectBot()}
                  disabled={busy}
                  className="rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                >
                  Desconectar bot
                </button>
              </div>
            ) : (
              <form onSubmit={connectBot} className="mt-3 flex flex-col gap-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                    token del bot
                  </span>
                  <input
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    className="field max-w-xl font-mono"
                    placeholder="123456789:AAH…"
                    spellCheck={false}
                    autoComplete="off"
                  />
                </label>
                <div>
                  <button
                    type="submit"
                    disabled={busy || token.trim().length < 20}
                    className="rounded-full border border-line px-4 py-1.5 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-40"
                  >
                    {busy ? "Conectando…" : "Conectar bot"}
                  </button>
                </div>
              </form>
            )}

            {botActive && bot?.lastError ? (
              <p className="mt-2 text-[11px] text-down">{bot.lastError}</p>
            ) : null}
          </div>

          {botActive && bot && (bot.chats.length > 0 || detected.length > 0) ? (
            <div className="rounded-lg border border-line bg-surface-2/30 px-4 py-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                lo que ve tu bot
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Chats y personas que han escrito desde que el bot está conectado.
                Para copiar sus señales, permite al trader o elige el chat entero.
              </p>

              {bot.chats.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5">
                  {bot.chats.map((item) => {
                    const readingAll = savedSenders.some(
                      (saved) =>
                        saved.senderId === "" && saved.chatRef === item.id,
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12px] text-ink">
                            {item.title}
                          </p>
                          <p className="truncate font-mono text-[9.5px] text-muted">
                            {item.type || "chat"} · id {item.id}
                          </p>
                        </div>
                        {readingAll ? (
                          <span className="rounded-full border border-up/40 bg-up/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-up">
                            leyendo todo
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void allowChat(item)}
                            disabled={busy}
                            className="shrink-0 rounded-full border border-accent/40 px-2.5 py-1 text-[10px] text-accent transition hover:bg-accent/10 disabled:opacity-40"
                          >
                            Leer todo este chat
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {detected.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5">
                  {detected.map((item) => (
                    <div
                      key={`${item.id}-${item.chatId}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-ink">
                          {item.name || item.username || item.id}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-muted">
                          @{item.username || "—"} · id {item.id} ·{" "}
                          {item.chatTitle || item.chatId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void allowDetected(item)}
                        disabled={busy}
                        className="shrink-0 rounded-full border border-accent/40 px-2.5 py-1 text-[10px] text-accent transition hover:bg-accent/10 disabled:opacity-40"
                      >
                        Permitir
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                remitentes permitidos
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {userConnected
                  ? "Con la cuenta personal puedes añadir al trader por su @usuario. Los canales privados que ya lees no necesitan lista blanca."
                  : botActive
                    ? "La Bot API no puede buscar @usuarios. Escribe en el grupo y permite al trader desde la lista de arriba, o lee el chat entero."
                    : "Conecta tu cuenta personal o el bot para gestionar remitentes."}
              </p>

              <div className="mt-3 flex flex-col gap-1.5">
                {savedSenders.length === 0 ? (
                  <p className="text-[11.5px] text-muted">
                    Todavía no hay nadie en la lista.
                  </p>
                ) : (
                  savedSenders.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-ink">
                          {item.senderId
                            ? item.name || item.username || item.senderId
                            : item.name || "Todo el chat"}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-muted">
                          {item.senderId
                            ? `@${item.username || "—"} · id ${item.senderId}`
                            : "cualquier remitente"}
                          {item.chatRef ? ` · ${item.chatRef}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeSender(item.id)}
                        className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10px] text-muted transition hover:border-down/40 hover:text-down"
                      >
                        Quitar
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                probar una lectura
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Esto es solo un banco de pruebas: no ejecuta nada. Cuando la
                cuenta esté conectada, las señales de tus chats se leen y
                clasifican solas, sin que toques nada.
              </p>
              <form onSubmit={testMessage} className="mt-2 flex flex-col gap-2">
                <textarea
                  ref={probeRef}
                  value={probe}
                  onChange={(event) => setProbe(event.target.value)}
                  rows={4}
                  placeholder="BUY XAUUSD @ 2345.10 SL 2338 TP 2360"
                  className="field min-h-[96px] resize-none font-mono text-[12px] leading-relaxed"
                  style={{ overflowY: "hidden" }}
                />
                <button
                  type="submit"
                  disabled={busy || probe.trim().length === 0}
                  className="self-start rounded-full border border-line px-4 py-1.5 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-40"
                >
                  Leer mensaje
                </button>
              </form>

              {preview ? (
                <div className="mt-3 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[11.5px]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    resultado · {preview.source}
                  </p>
                  <p className="mt-1 text-ink">
                    {preview.parsed.action === "open"
                      ? `${preview.parsed.side === "buy" ? "Compra" : "Venta"} ${preview.parsed.symbol}`
                      : preview.parsed.action === "close"
                        ? `Cerrar ${preview.parsed.symbol || "todo"}`
                        : preview.parsed.action === "modify"
                          ? `Ajustar ${preview.parsed.symbol || "posición"}`
                          : "No es una orden"}
                  </p>
                  <p className="mt-1 font-mono text-[10.5px] text-muted">
                    entrada {money(preview.parsed.entry)} · SL{" "}
                    {money(preview.parsed.sl)} · TP {money(preview.parsed.tp)} ·
                    confianza {Math.round(preview.parsed.confidence * 100)}%
                  </p>
                  {preview.parsed.reason ? (
                    <p className="mt-1 text-[11px] text-muted">
                      {preview.parsed.reason}
                    </p>
                  ) : null}
                  {preview.note ? (
                    <p className="mt-1 text-[11px] text-accent">{preview.note}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                bandeja · últimos mensajes
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  borrar tras
                  <select
                    value={data?.retentionDays ?? 0}
                    onChange={(event) =>
                      void changeRetention(Number(event.target.value))
                    }
                    disabled={busy}
                    className="rounded-full border border-line bg-surface-2 px-2 py-1 font-mono text-[10px] text-ink outline-none disabled:opacity-50"
                  >
                    <option value={0}>nunca</option>
                    <option value={1}>1 día</option>
                    <option value={7}>7 días</option>
                    <option value={30}>30 días</option>
                  </select>
                </label>
                {(data?.signals ?? []).length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void clearSignals()}
                    disabled={busy}
                    className="rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                  >
                    Limpiar bandeja
                  </button>
                ) : null}
              </div>
            </div>
            {(data?.signals ?? []).length === 0 ? (
              <p className="mt-2 text-[11.5px] text-muted">
                Aún no ha llegado nada. En cuanto el trader escriba, aparecerá
                aquí con lo que Oryon entendió y el motivo si se descartó.
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-left text-[11.5px]">
                  <thead className="bg-surface-2/50 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                    <tr>
                      <th className="px-3 py-2">hora</th>
                      <th className="px-3 py-2">remitente</th>
                      <th className="px-3 py-2">lectura</th>
                      <th className="px-3 py-2">estado</th>
                      <th className="px-2 py-2">
                        <span className="sr-only">eliminar</span>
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
                            {row.hasPhoto ? "foto · " : ""}
                            {row.text || "sin texto"}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          {row.action === "open" ? (
                            <span className="font-mono text-[10.5px] text-ink">
                              {row.side === "buy" ? "compra" : "venta"}{" "}
                              {row.symbol} · SL {money(row.sl)} · TP{" "}
                              {money(row.tp)}
                            </span>
                          ) : row.action === "close" ? (
                            <span className="font-mono text-[10.5px]">
                              cerrar {row.symbol || "todo"}
                            </span>
                          ) : row.action === "modify" ? (
                            <span className="font-mono text-[10.5px]">
                              ajustar {row.symbol || "posición"}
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
                            {STATUS_LABEL[row.status] ?? row.status}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void removeSignal(row.id)}
                            disabled={busy}
                            title="Eliminar este mensaje"
                            aria-label="Eliminar este mensaje"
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
