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

interface StatusPayload {
  ok: boolean;
  available: boolean;
  connected?: boolean;
  reason?: string;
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

  const [apiId, setApiId] = useState("");
  const [apiHash, setApiHash] = useState("");
  const [dial, setDial] = useState("34");
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const [sender, setSender] = useState("");
  const [chatRef, setChatRef] = useState("");

  const [probe, setProbe] = useState("");
  const probeRef = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<{ source: string; parsed: ParsedPreview; note?: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/telegram/status", { cache: "no-store" });
      const payload = (await response.json()) as StatusPayload;
      if (!payload.ok) throw new Error("No se pudo leer el estado.");
      setData(payload);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo leer el estado de Telegram.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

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
          : "Cuenta conectada.",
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
      setNotice("Cuenta conectada.");
      setPassword("");
      await load();
    } catch (passwordError) {
      setError(passwordError instanceof Error ? passwordError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    if (!window.confirm("¿Cerrar la sesión de Telegram en este PC?")) return;
    setBusy(true);
    try {
      await request("/api/telegram/logout");
      setNotice("Sesión cerrada.");
      await load();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Error.");
    } finally {
      setBusy(false);
    }
  };

  const addSender = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/telegram/senders", { username: sender, chatRef });
      setNotice("Remitente añadido.");
      setSender("");
      await load();
    } catch (senderError) {
      setError(senderError instanceof Error ? senderError.message : "Error.");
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
  const connected = Boolean(data?.connected);
  const status = account?.status ?? "disconnected";

  return (
    <section className="card-shadow-sm mb-8 rounded-xl border border-line bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            señales de telegram
            <FieldHelp
              text="Oryon lee los mensajes de las personas que tú elijas y los convierte en órdenes. En esta fase solo las apunta en la bandeja: no envía nada al bróker hasta que lo actives."
              label="Cómo funciona"
            />
          </span>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            Copia lo que publica tu trader
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-[1.7] text-muted">
            Conecta tu cuenta, elige al trader por su ID y Oryon leerá solo sus
            mensajes. El resto de la conversación se ignora.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            connected
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {connected
            ? `conectado${account?.username ? ` · @${account.username}` : ""}`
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
          {account && status !== "disconnected" ? (
            <div className="rounded-lg border border-line bg-surface-2/40 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                    cuenta
                  </p>
                  <p className="mt-1 font-mono text-[12px] text-ink">
                    {account.phone || "—"}
                    {account.username ? ` · @${account.username}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  disabled={busy}
                  className="rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                >
                  Desconectar
                </button>
              </div>
              {account.lastError ? (
                <p className="mt-2 text-[11px] text-down">{account.lastError}</p>
              ) : null}
            </div>
          ) : null}

          {status === "disconnected" || status === "error" ? (
            <form onSubmit={startLogin} className="grid gap-3 sm:grid-cols-2">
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
              <div className="flex flex-col gap-1.5 sm:col-span-2">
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
              <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
                Se obtienen en{" "}
                <a
                  href="https://my.telegram.org"
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent hover:underline"
                >
                  my.telegram.org
                </a>{" "}
                → API development tools. Usa el número de la cuenta: eliges el
                país y escribes el número sin el prefijo. La sesión se guarda
                cifrada en este PC, nunca en la web.
              </p>
              <div className="sm:col-span-2">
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
          ) : null}

          {status === "code" ? (
            <form onSubmit={sendCode} className="flex flex-wrap items-end gap-2">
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
          ) : null}

          {status === "password" ? (
            <form
              onSubmit={sendPassword}
              className="flex flex-wrap items-end gap-2"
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
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                remitentes permitidos
              </p>
              <form onSubmit={addSender} className="mt-2 flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                    @usuario del trader
                  </span>
                  <input
                    value={sender}
                    onChange={(event) => setSender(event.target.value)}
                    className="field w-48 font-mono"
                    placeholder="@trader"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                    chat (opcional)
                  </span>
                  <input
                    value={chatRef}
                    onChange={(event) => setChatRef(event.target.value)}
                    className="field w-44 font-mono"
                    placeholder="@canal o -100…"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy || !connected || sender.trim().length < 2}
                  className="rounded-full border border-line px-4 py-2 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-40"
                >
                  Añadir
                </button>
              </form>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Se guarda el ID interno, no el nombre: si el trader se renombra,
                el filtro sigue funcionando.
              </p>

              <div className="mt-3 flex flex-col gap-1.5">
                {(data?.senders ?? []).length === 0 ? (
                  <p className="text-[11.5px] text-muted">
                    Todavía no hay nadie en la lista.
                  </p>
                ) : (
                  data?.senders.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-ink">
                          {item.name || item.username || item.senderId}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-muted">
                          @{item.username || "—"} · id {item.senderId}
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
                Esto es solo un banco de pruebas: no ejecuta nada. Cuando
                conectes la cuenta y añadas al trader, sus mensajes se leen y
                clasifican solos, sin que toques nada.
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
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
              bandeja · últimos mensajes
            </p>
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
                    </tr>
                  </thead>
                  <tbody>
                    {data?.signals.map((row) => (
                      <tr key={row.id} className="border-t border-line/60 align-top">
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
                              {row.symbol} · SL {money(row.sl)} · TP {money(row.tp)}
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
