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
  mt5?: {
    login: number;
    balance: number;
    equity: number;
    currency: string;
    tradeMode: number;
  } | null;
}

interface AutoSettings {
  autoExecuteEnabled: boolean;
  autoExecuteMinConfidence: number;
  autoExecuteRiskPct: number;
  autoExecuteSizeMode: "risk" | "lots" | "money" | string;
  autoExecuteLots: number;
  autoExecuteMoney: number;
  autoExecuteMaxPositions: number;
  autoExecuteAllowReal: boolean;
  autoTakeProfitEnabled: boolean;
  autoTakeProfitRr: number;
  signalRetentionDays: number;
}

const STATUS_LABEL: Record<string, string> = {
  parsed: "orden leída",
  rejected: "no ejecutada",
  ignored: "no es orden",
  executed: "ejecutada",
  error: "no ejecutada",
  received: "recibida",
};

const STATUS_CLASS: Record<string, string> = {
  parsed: "border-accent/40 bg-accent/5 text-accent",
  rejected: "border-accent/40 bg-accent/5 text-accent",
  ignored: "border-line bg-surface-2 text-muted",
  executed: "border-up/40 bg-up/10 text-up",
  error: "border-accent/40 bg-accent/5 text-accent",
  received: "border-line bg-surface-2 text-muted",
};

const SECTION =
  "group overflow-hidden rounded-xl border border-line bg-surface transition hover:border-accent/30";
const SECTION_HEADER =
  "flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4";
const SECTION_TITLE =
  "flex items-center gap-2.5 text-[12px] font-medium tracking-tight text-ink";
const SECTION_BADGE =
  "rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-accent";
const SECTION_CHEVRON =
  "grid h-6 w-6 place-items-center rounded-full border border-line text-[10px] text-muted transition group-open:rotate-180";
const SECTION_ICON =
  "grid h-7 w-7 place-items-center rounded-lg bg-accent/10 text-[13px] text-accent";

function money(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("es-ES");
}

/** Porcentaje legible: 500 y 1,2 en vez de 500.00 y 1.20. */
function percent(value: number): string {
  return value >= 10 ? String(Math.round(value)) : value.toFixed(1);
}

/** Texto de búsqueda sin mayúsculas ni tildes: «Señales» encuentra «senales». */
function searchKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function TelegramPanel() {
  const t = useT();
  const [data, setData] = useState<StatusPayload | null>(null);
  const [settings, setSettings] = useState<AutoSettings | null>(null);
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
  const [chatQuery, setChatQuery] = useState("");

  // Tamaño elegido al abrir una operación a mano: lotes exactos o dinero a
  // arriesgar hasta el stop (los lotes se calculan con la distancia entrada-SL).
  // Se recuerda el último usado; solo se pinta dentro del diálogo, así que
  // leerlo en el estado inicial no rompe la hidratación.
  const [sizing, setSizing] = useState<{
    mode: "lots" | "money";
    lots: string;
    money: string;
  }>(() => {
    const fallback = { mode: "lots" as const, lots: "0.01", money: "50" };
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem("oryon.telegram.sizing");
      if (!raw) return fallback;
      const saved = JSON.parse(raw) as {
        mode?: string;
        lots?: unknown;
        money?: unknown;
      };
      return {
        mode: saved.mode === "money" ? "money" : "lots",
        lots: typeof saved.lots === "string" && saved.lots ? saved.lots : fallback.lots,
        money:
          typeof saved.money === "string" && saved.money ? saved.money : fallback.money,
      };
    } catch {
      return fallback;
    }
  });
  const [execTarget, setExecTarget] = useState<SignalRow | null>(null);


  const chatsLoaded = useRef(false);
  const caughtUp = useRef(false);
  const settingsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSettings = useRef<Partial<AutoSettings>>({});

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
      const [response, settingsResponse] = await Promise.all([
        fetch("/api/telegram/status", { cache: "no-store" }),
        fetch("/api/telegram/settings", { cache: "no-store" }),
      ]);
      const payload = (await response.json()) as StatusPayload;
      if (!payload.ok) throw new Error("No se pudo leer el estado.");
      const settingsPayload = (await settingsResponse
        .json()
        .catch(() => null)) as
        | { ok?: boolean; settings?: AutoSettings }
        | null;
      if (settingsPayload?.ok && settingsPayload.settings) {
        setSettings(settingsPayload.settings);
      }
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

  // Los controles (slider, número) guardan solos, con 400 ms de respiro para no
  // lanzar una petición por cada píxel que se arrastra.
  const saveAutoSettings = (patch: Partial<AutoSettings>) => {
    setSettings((current) => (current ? { ...current, ...patch } : current));
    pendingSettings.current = { ...pendingSettings.current, ...patch };
    if (settingsTimer.current) clearTimeout(settingsTimer.current);
    settingsTimer.current = setTimeout(() => {
      const body = pendingSettings.current;
      pendingSettings.current = {};
      void (async () => {
        try {
          const payload = await request("/api/telegram/settings", body);
          if (payload.settings) setSettings(payload.settings as AutoSettings);
          setError("");
        } catch (saveError) {
          setError(
            saveError instanceof Error
              ? saveError.message
              : "No se pudo guardar el ajuste.",
          );
        }
      })();
    }, 400);
  };

  const executeOne = async (
    id: string,
    size?: { mode: "lots" | "money"; value: number },
  ) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = await request(
        `/api/telegram/signals/${id}/execute`,
        size ? { mode: size.mode, value: size.value } : undefined,
      );
      setNotice(String(payload.message ?? "Ejecutada."));
    } catch (executeError) {
      // Un rechazo del bróker no es un fallo de la app: se informa sin rojo.
      const message =
        executeError instanceof Error
          ? executeError.message
          : t("No se pudo ejecutar la señal.");
      setNotice(
        /puente|bridge|MT5|MetaTrader|ECONNREFUSED|no está escuchando/i.test(
          message,
        )
          ? t("No ejecutada: MetaTrader 5 no está conectado.")
          : message,
      );
    } finally {
      setBusy(false);
      await load();
    }
  };

  // El botón ▶ de una apertura abre el selector de tamaño; cerrar o ajustar no
  // necesitan tamaño y se lanzan directamente.
  const confirmExecute = async () => {
    if (!execTarget) return;
    const raw =
      sizing.mode === "lots" ? sizing.lots : sizing.money;
    const value = Number(raw.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setError(t("Indica un tamaño mayor que cero."));
      return;
    }
    try {
      window.localStorage.setItem(
        "oryon.telegram.sizing",
        JSON.stringify(
          sizing.mode === "lots"
            ? { ...sizing, lots: raw }
            : { ...sizing, money: raw },
        ),
      );
    } catch {
      // Sin almacenamiento local se ejecuta igual.
    }
    const target = execTarget;
    setExecTarget(null);
    await executeOne(target.id, { mode: sizing.mode, value });
  };

  const executeAll = async () => {
    if (
      !window.confirm(
        t("¿Ejecutar todas las órdenes pendientes en MetaTrader?"),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = await request("/api/telegram/signals/execute", {
        all: true,
      });
      setNotice(String(payload.message ?? "Hecho."));
    } catch (executeError) {
      setError(
        executeError instanceof Error
          ? executeError.message
          : "No se pudieron ejecutar las señales.",
      );
    } finally {
      setBusy(false);
      await load();
    }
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
  const sizeMode =
    settings?.autoExecuteSizeMode === "lots"
      ? "lots"
      : settings?.autoExecuteSizeMode === "money"
        ? "money"
        : "risk";

  // Cuánto dinero hay y cuánto se arriesga en cada operación según el tamaño
  // elegido: el importe sale del saldo/equity que informa MetaTrader.
  const equity = data?.mt5?.equity ?? null;
  const balance = data?.mt5?.balance ?? null;
  const currency = data?.mt5?.currency ?? "";
  // El dinero a arriesgar nunca puede superar el saldo de la cuenta.
  const moneyCap = equity !== null && equity > 0 ? Math.floor(equity) : null;
  const moneyValue =
    moneyCap !== null
      ? Math.min(settings?.autoExecuteMoney ?? 50, moneyCap)
      : (settings?.autoExecuteMoney ?? 50);
  const riskMoney =
    sizeMode === "risk"
      ? equity !== null
        ? (equity * (settings?.autoExecuteRiskPct ?? 1)) / 100
        : null
      : sizeMode === "money"
        ? moneyValue
        : null;
  const riskOverEquityPct =
    riskMoney !== null && equity !== null && equity > 0
      ? (riskMoney / equity) * 100
      : null;

  // Búsqueda por nombre (título, @usuario o id) sin distinguir tildes.
  const query = searchKey(chatQuery.trim());
  const visibleChats = query
    ? chats.filter((chat) =>
        searchKey(`${chat.title} ${chat.username} ${chat.chatId}`).includes(
          query,
        ),
      )
    : chats;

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
            <details className={SECTION}>
              <summary className={SECTION_HEADER}>
                <span className={SECTION_TITLE}>
                  <span aria-hidden className={SECTION_ICON}>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 11a9 9 0 0 1 9 9" />
                      <path d="M4 4a16 16 0 0 1 16 16" />
                      <circle cx="5" cy="19" r="1" />
                    </svg>
                  </span>
                  {t("canales y grupos privados")}
                  <span className={SECTION_BADGE}>{chats.length}</span>
                </span>
                <span aria-hidden className={SECTION_CHEVRON}>
                  ▾
                </span>
              </summary>
              <div className="border-t border-line/70 px-4 py-4">
                <p className="text-[11px] leading-relaxed text-muted">
                  {t("Los canales y grupos donde ya estás se leen solos. Silencia los que no quieras copiar; el resto se ignora.")}
                </p>

                <label className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 transition focus-within:border-accent/50">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5 shrink-0 text-muted"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    value={chatQuery}
                    onChange={(event) => setChatQuery(event.target.value)}
                    placeholder={t("Buscar canal o grupo…")}
                    aria-label={t("Buscar canal o grupo…")}
                    className="min-w-0 flex-1 bg-transparent text-[12px] text-ink outline-none placeholder:text-muted/60"
                  />
                  {chatQuery ? (
                    <button
                      type="button"
                      onClick={() => setChatQuery("")}
                      aria-label={t("Limpiar búsqueda")}
                      className="shrink-0 rounded-full px-1 text-[15px] leading-none text-muted transition hover:text-ink"
                    >
                      ×
                    </button>
                  ) : null}
                </label>

                {chatQuery.trim() ? (
                  <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                    {visibleChats.length} / {chats.length}
                  </p>
                ) : null}

                {visibleChats.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-line bg-paper px-3 py-3 text-[11.5px] text-muted">
                    {t("No hay canales ni grupos que coincidan.")}
                  </p>
                ) : (
                  <div className="mt-3 flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                    {visibleChats.map((chat) => (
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
                )}
              </div>
            </details>
          ) : null}

          <details className={SECTION}>
            <summary className={SECTION_HEADER}>
              <span className={SECTION_TITLE}>
                <span aria-hidden className={SECTION_ICON}>
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
                    <path d="M1 14h6M9 8h6M17 16h6" />
                  </svg>
                </span>
                {t("ejecución automática")}
                <span className={SECTION_BADGE}>
                  {settings?.autoExecuteEnabled
                    ? `${t("Automático")} · ${Math.round((settings.autoExecuteMinConfidence ?? 0.7) * 100)}%`
                    : t("Manual")}
                </span>
              </span>
              <span aria-hidden className={SECTION_CHEVRON}>
                ▾
              </span>
            </summary>
            <div className="border-t border-line/70 px-4 py-4">
              <p className="text-[11px] leading-relaxed text-muted">
                {t(
                  "Oryon lee el mensaje, lo clasifica con un % de confianza y, si llega al mínimo, envía la orden a MetaTrader. También puedes ejecutar una o todas a mano desde la bandeja.",
                )}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => saveAutoSettings({ autoExecuteEnabled: true })}
                  disabled={busy || !settings}
                  className={`rounded-lg border px-3 py-2 text-[12px] transition disabled:opacity-40 ${
                    settings?.autoExecuteEnabled
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line text-muted hover:border-accent/30 hover:text-ink"
                  }`}
                >
                  {t("Automático")}
                </button>
                <button
                  type="button"
                  onClick={() => saveAutoSettings({ autoExecuteEnabled: false })}
                  disabled={busy || !settings}
                  className={`rounded-lg border px-3 py-2 text-[12px] transition disabled:opacity-40 ${
                    settings && !settings.autoExecuteEnabled
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-line text-muted hover:border-accent/30 hover:text-ink"
                  }`}
                >
                  {t("Manual")}
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {settings?.autoExecuteEnabled
                  ? t(
                      "Cada señal se ejecuta en cuanto llega si supera la confianza mínima.",
                    )
                  : t(
                      "Las señales se quedan en la bandeja. Pulsa ▶ en la que quieras lanzar.",
                    )}
              </p>

              {settings?.autoExecuteEnabled ? (
                <label className="mt-4 block font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  {t("Confianza mínima")} ·{" "}
                  {Math.round((settings?.autoExecuteMinConfidence ?? 0.7) * 100)}%
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={Math.round(
                      (settings?.autoExecuteMinConfidence ?? 0.7) * 100,
                    )}
                    onChange={(event) =>
                      saveAutoSettings({
                        autoExecuteMinConfidence:
                          Number(event.target.value) / 100,
                      })
                    }
                    disabled={busy || !settings}
                    className="mt-1 w-full disabled:opacity-40"
                  />
                </label>
              ) : null}

              <div className="mt-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                  {t("Tamaño por operación")}
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface-2 p-1">
                  {(["risk", "lots", "money"] as const).map((mode) => {
                    const active =
                      (settings?.autoExecuteSizeMode ?? "risk") === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          saveAutoSettings({ autoExecuteSizeMode: mode })
                        }
                        disabled={busy || !settings}
                        aria-pressed={active}
                        className={
                          active
                            ? "rounded-md bg-accent px-2 py-1.5 text-[11.5px] font-medium text-paper"
                            : "rounded-md px-2 py-1.5 text-[11.5px] text-muted transition hover:text-ink"
                        }
                      >
                        {mode === "risk"
                          ? t("Riesgo %")
                          : mode === "lots"
                            ? t("Lotes")
                            : t("Dinero")}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[11px] text-muted">
                    {sizeMode === "risk"
                      ? t("Riesgo por operación (%)")
                      : sizeMode === "lots"
                        ? t("Volumen en lotes")
                        : t("Dinero a arriesgar")}
                    {sizeMode === "risk" ? (
                      <input
                        type="number"
                        min={0.1}
                        max={10}
                        step={0.1}
                        value={settings?.autoExecuteRiskPct ?? 1}
                        onChange={(event) =>
                          saveAutoSettings({
                            autoExecuteRiskPct: Number(event.target.value),
                          })
                        }
                        disabled={busy || !settings}
                        className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50 disabled:opacity-40"
                      />
                    ) : sizeMode === "lots" ? (
                      <input
                        type="number"
                        min={0.01}
                        max={1000}
                        step={0.01}
                        value={settings?.autoExecuteLots ?? 0.01}
                        onChange={(event) =>
                          saveAutoSettings({
                            autoExecuteLots: Number(event.target.value),
                          })
                        }
                        disabled={busy || !settings}
                        className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50 disabled:opacity-40"
                      />
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={
                          equity !== null && equity > 0
                            ? Math.floor(equity)
                            : undefined
                        }
                        step={1}
                        value={moneyValue}
                        onChange={(event) => {
                          const raw = Number(event.target.value);
                          const next =
                            moneyCap !== null &&
                            Number.isFinite(raw) &&
                            raw > moneyCap
                              ? moneyCap
                              : raw;
                          saveAutoSettings({ autoExecuteMoney: next });
                        }}
                        disabled={busy || !settings}
                        className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50 disabled:opacity-40"
                      />
                    )}
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-muted">
                    {t("Máximo de posiciones")}
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step={1}
                      value={settings?.autoExecuteMaxPositions ?? 3}
                      onChange={(event) =>
                        saveAutoSettings({
                          autoExecuteMaxPositions: Number(event.target.value),
                        })
                      }
                      disabled={busy || !settings}
                      className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50 disabled:opacity-40"
                    />
                  </label>
                </div>

                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  {sizeMode === "risk"
                    ? t(
                        "Se arriesga ese % del saldo hasta el stop; los lotes salen solos.",
                      )
                    : sizeMode === "lots"
                      ? t(
                          "Cada operación automática usa exactamente ese volumen.",
                        )
                      : t(
                          "Cada operación arriesga ese importe hasta el stop; los lotes se calculan solos.",
                        )}
                </p>

                {sizeMode === "money" && equity !== null && equity > 0 ? (
                  <p className="mt-1 text-[10px] text-muted/70">
                    {t("Máximo")}: {money(Math.floor(equity))} {currency} ·{" "}
                    {t("no puedes arriesgar más de tu saldo")}
                  </p>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2 text-[11px] text-muted">
                  {balance !== null || equity !== null ? (
                    <span>
                      {t("Cuenta")}:{" "}
                      <strong className="font-mono text-[11.5px] text-ink/85">
                        {money(equity ?? balance ?? 0)} {currency}
                      </strong>
                    </span>
                  ) : (
                    <span>{t("Puente de MT5 sin conexión.")}</span>
                  )}

                  {riskMoney !== null ? (
                    <span
                      className={
                        riskOverEquityPct !== null && riskOverEquityPct >= 100
                          ? "text-down"
                          : riskOverEquityPct !== null && riskOverEquityPct > 5
                            ? "text-accent"
                            : undefined
                      }
                    >
                      {t("Riesgo por operación")}:{" "}
                      <strong className="font-mono text-[11.5px]">
                        {money(Math.round(riskMoney))} {currency}
                      </strong>
                      {riskOverEquityPct !== null
                        ? ` · ${percent(riskOverEquityPct)} ${t("% del saldo")}`
                        : ""}
                    </span>
                  ) : sizeMode === "lots" ? (
                    <span>
                      {t("lotes por operación")}:{" "}
                      <strong className="font-mono text-[11.5px] text-ink/85">
                        {settings?.autoExecuteLots ?? 0.01}
                      </strong>{" "}
                      · {t("el riesgo depende del stop de cada señal")}
                    </span>
                  ) : null}
                </div>

                {riskOverEquityPct !== null && riskOverEquityPct >= 100 ? (
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-down">
                    {t(
                      "Estás arriesgando más que el saldo de la cuenta en cada operación.",
                    )}
                  </p>
                ) : null}
              </div>

              <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-3">
                <label className="flex items-center justify-between gap-3 text-[12px] text-ink">
                  <span>{t("TP automático si la señal no lo trae")}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings?.autoTakeProfitEnabled)}
                    onChange={(event) =>
                      saveAutoSettings({
                        autoTakeProfitEnabled: event.target.checked,
                      })
                    }
                    disabled={busy || !settings}
                    className="h-4 w-4 disabled:opacity-40"
                  />
                </label>
                {settings?.autoTakeProfitEnabled ? (
                  <label className="mt-2 flex flex-col gap-1 text-[11px] text-muted">
                    {t("Multiplicador del riesgo (x)")}
                    <input
                      type="number"
                      min={0.1}
                      max={20}
                      step={0.1}
                      value={settings.autoTakeProfitRr ?? 1.5}
                      onChange={(event) =>
                        {
                          const value = Number(event.target.value);
                          if (Number.isFinite(value)) {
                            saveAutoSettings({ autoTakeProfitRr: value });
                          }
                        }
                      }
                      disabled={busy || !settings}
                      className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50 disabled:opacity-40"
                    />
                    <span className="text-[10px] leading-relaxed text-muted/70">
                      {t(
                        "Se calcula desde la entrada hasta el stop. Si la señal no trae stop, no se inventa.",
                      )}
                    </span>
                  </label>
                ) : null}
              </div>

              <label className="mt-3 flex items-center justify-between gap-3 text-[12px] text-ink">
                <span>{t("Permitir cuenta real")}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings?.autoExecuteAllowReal)}
                  onChange={(event) =>
                    saveAutoSettings({
                      autoExecuteAllowReal: event.target.checked,
                    })
                  }
                  disabled={busy || !settings}
                  className="h-4 w-4 disabled:opacity-40"
                />
              </label>
            </div>
          </details>

          {/* La bandeja arranca abierta: las operaciones y su botón ▶ son lo
              primero que se quiere ver al entrar. */}
          <details className={SECTION} open>
            <summary className={SECTION_HEADER}>
              <span className={SECTION_TITLE}>
                <span aria-hidden className={SECTION_ICON}>
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M8 6h13M8 12h13M8 18h13" />
                    <path d="M3 6h.01M3 12h.01M3 18h.01" />
                  </svg>
                </span>
                {t("bandeja · últimos mensajes")}
                <span className={SECTION_BADGE}>
                  {(data?.signals ?? []).length}
                </span>
              </span>
              <span aria-hidden className={SECTION_CHEVRON}>
                ▾
              </span>
            </summary>

            <div className="border-t border-line/70 px-4 py-4">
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
                {(data?.signals ?? []).some(
                  (row) => row.action !== "none" && row.status !== "executed",
                ) ? (
                  <button
                    type="button"
                    onClick={() => void executeAll()}
                    disabled={busy}
                    className="rounded-full border border-up/40 bg-up/10 px-3 py-1 text-[10.5px] text-up transition hover:bg-up/15 disabled:opacity-50"
                  >
                    {t("Ejecutar todas")}
                  </button>
                ) : null}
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
                {t("Aquí solo aparecen operaciones. Cuando el trader envíe una orden verás el activo, la entrada, el SL/TP y su % de confianza.")}
              </p>
            ) : (
              <div className="mt-2 max-h-80 overflow-auto rounded-lg border border-line">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 z-10 bg-surface-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                    <tr>
                      <th className="px-3 py-2">{t("hora")}</th>
                      <th className="px-3 py-2">{t("remitente")}</th>
                      <th className="px-3 py-2">{t("lectura")}</th>
                      <th className="px-3 py-2">{t("conf.")}</th>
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
                        className="border-t border-line/60 align-top even:bg-surface-2/20"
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
                        <td className="px-3 py-2 font-mono text-[10px]">
                          <span
                            className={
                              row.confidence >=
                              (settings?.autoExecuteMinConfidence ?? 0.7)
                                ? "text-up"
                                : "text-muted"
                            }
                          >
                            {Math.round(row.confidence * 100)}%
                          </span>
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
                          {row.action !== "none" && row.status !== "executed" ? (
                            <button
                              type="button"
                              onClick={() =>
                                row.action === "open"
                                  ? setExecTarget(row)
                                  : void executeOne(row.id)
                              }
                              disabled={busy}
                              title={t("Ejecutar en MetaTrader")}
                              aria-label={t("Ejecutar en MetaTrader")}
                              className="mr-1 rounded-full border border-up/40 bg-up/10 px-1.5 py-1 leading-none text-up transition hover:bg-up/15 disabled:opacity-40"
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="h-3 w-3"
                                fill="currentColor"
                                aria-hidden
                              >
                                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                              </svg>
                            </button>
                          ) : null}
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

          {execTarget ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm"
              onClick={() => setExecTarget(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t("Ejecutar en MetaTrader")}
                className="card-shadow-sm w-full max-w-sm rounded-xl border border-line bg-surface"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
                      {t("Ejecutar en MetaTrader")}
                    </p>
                    <p className="mt-1 truncate font-mono text-[11.5px] text-ink">
                      {execTarget.side === "sell" ? "venta" : "compra"}{" "}
                      {execTarget.symbol}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExecTarget(null)}
                    aria-label={t("cerrar")}
                    className="rounded-full px-1.5 text-[16px] leading-none text-muted transition hover:text-ink"
                  >
                    ×
                  </button>
                </div>

                <div className="px-4 py-4">
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted/70">
                    {t("Tamaño de la operación")}
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-2 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSizing((current) => ({ ...current, mode: "lots" }))
                      }
                      aria-pressed={sizing.mode === "lots"}
                      className={
                        sizing.mode === "lots"
                          ? "rounded-md bg-accent px-3 py-1.5 text-[11.5px] font-medium text-paper"
                          : "rounded-md px-3 py-1.5 text-[11.5px] text-muted transition hover:text-ink"
                      }
                    >
                      {t("Lotes")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSizing((current) => ({ ...current, mode: "money" }))
                      }
                      aria-pressed={sizing.mode === "money"}
                      className={
                        sizing.mode === "money"
                          ? "rounded-md bg-accent px-3 py-1.5 text-[11.5px] font-medium text-paper"
                          : "rounded-md px-3 py-1.5 text-[11.5px] text-muted transition hover:text-ink"
                      }
                    >
                      {t("Dinero")}
                    </button>
                  </div>

                  <label className="mt-3 flex flex-col gap-1.5">
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted/70">
                      {sizing.mode === "lots"
                        ? t("Volumen en lotes")
                        : t("Dinero a arriesgar")}
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step={sizing.mode === "lots" ? "0.01" : "1"}
                      value={
                        sizing.mode === "lots" ? sizing.lots : sizing.money
                      }
                      onChange={(event) =>
                        setSizing((current) =>
                          current.mode === "lots"
                            ? { ...current, lots: event.target.value }
                            : { ...current, money: event.target.value },
                        )
                      }
                      className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2 text-[12.5px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
                    />
                  </label>
                  <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                    {sizing.mode === "lots"
                      ? t("Se envía ese volumen exacto a MetaTrader.")
                      : t(
                          "Calculamos los lotes con la distancia entre la entrada y el stop.",
                        )}
                  </p>
                </div>

                <div className="flex justify-end gap-2 border-t border-line/70 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExecTarget(null)}
                    className="rounded-full border border-line px-4 py-2 text-[11.5px] text-muted transition hover:border-accent/40 hover:text-accent"
                  >
                    {t("Cancelar")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmExecute()}
                    disabled={busy}
                    className="rounded-full bg-accent px-4 py-2 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
                  >
                    {busy ? t("Ejecutando…") : t("Ejecutar")}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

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
