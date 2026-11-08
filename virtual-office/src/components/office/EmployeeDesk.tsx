import { useEffect, useRef, useState } from "react";
import { modelFor, useOfficeStore } from "@/stores/office";
import type { ChatMessage } from "@/lib/office/types";
import { Avatar, EmptyState, RichText, Spinner } from "./ui";

const EMPTY_MESSAGES: ChatMessage[] = [];

export function EmployeeDesk() {
  const activeEmployeeId = useOfficeStore((state) => state.activeEmployeeId);
  const company = useOfficeStore((state) => state.company);
  const messages = useOfficeStore((state) =>
    activeEmployeeId ? (state.messages[activeEmployeeId] ?? EMPTY_MESSAGES) : EMPTY_MESSAGES,
  );
  const busy = useOfficeStore((state) => (activeEmployeeId ? Boolean(state.busy[activeEmployeeId]) : false));
  const modelOverrides = useOfficeStore((state) => state.modelOverrides);
  const sendMessage = useOfficeStore((state) => state.sendMessage);
  const clearConversation = useOfficeStore((state) => state.clearConversation);
  const setModel = useOfficeStore((state) => state.setModel);
  const closePanel = useOfficeStore((state) => state.closePanel);
  const openPanel = useOfficeStore((state) => state.openPanel);

  const [input, setInput] = useState("");
  const [deliverable, setDeliverable] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const employee = company?.employees.find((entry) => entry.id === activeEmployeeId) ?? null;
  const override = activeEmployeeId ? modelOverrides[activeEmployeeId] : "";
  const effectiveModel = employee ? modelFor(employee, modelOverrides) : "";

  useEffect(() => {
    setInput("");
    setDeliverable(false);
  }, [activeEmployeeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);

  if (!employee) {
    return (
      <aside className="oo-drawer">
        <header className="oo-head">
          <div className="oo-head__title">
            <h2>Escritorio</h2>
            <span>Sin empleado seleccionado</span>
          </div>
          <div className="oo-head__spacer" />
          <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
            ✕
          </button>
        </header>
        <div className="oo-body">
          <EmptyState icon="🪑" title="Elige un empleado">
            Abre la pestaña Equipo y pulsa una tarjeta, o haz clic en un NPC dentro de la oficina.
          </EmptyState>
        </div>
      </aside>
    );
  }

  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void sendMessage(employee.id, text, { deliverable });
  };

  const modelOptions = Array.from(
    new Set([employee.defaultModel, ...(company?.presetModels ?? []), ...(company?.models ?? []).map((model) => model.id), effectiveModel]),
  );

  return (
    <aside className="oo-drawer">
      <header className="oo-head">
        <button
          type="button"
          className="oo-close"
          onClick={() => openPanel("team")}
          aria-label="Volver al equipo"
          title="Volver al equipo"
        >
          ←
        </button>
        <Avatar emoji={employee.emoji} color={employee.departmentColor} size={36} />
        <div className="oo-head__title">
          <h2>{employee.name}</h2>
          <span style={{ color: employee.departmentColor }}>
            {employee.role} · {employee.departmentName}
          </span>
        </div>
        <div className="oo-head__spacer" />
        <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(148,163,184,.14)", display: "flex", gap: 8, alignItems: "center" }}>
        <span className="oo-tiny oo-muted oo-mono">MODELO</span>
        <select
          className="oo-select"
          style={{ maxWidth: 240, padding: "6px 26px 6px 9px", fontSize: 11 }}
          value={override || "__default"}
          onChange={(event) => {
            const value = event.target.value;
            setModel(employee.id, value === "__default" ? "" : value);
          }}
          title="Modelo que ejecuta este puesto. Se guarda en este navegador."
        >
          <option value="__default">Por defecto · {employee.defaultModel}</option>
          {modelOptions
            .filter((model) => model && model !== employee.defaultModel)
            .map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
        </select>
        <div className="oo-head__spacer" />
        <button
          type="button"
          className="oo-btn oo-btn--ghost oo-btn--sm"
          onClick={() => clearConversation(employee.id)}
          disabled={messages.length === 0 || busy}
        >
          Limpiar
        </button>
      </div>

      <div className="oo-chat">
        <div className="oo-chat__scroll oo-scroll">
          {messages.length === 0 ? (
            <div className="oo-card">
              <div className="oo-row" style={{ alignItems: "center", marginBottom: 8 }}>
                <Avatar emoji={employee.emoji} color={employee.departmentColor} size={42} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="oo-emp__name">
                    {employee.name}
                    <span className="oo-chip oo-chip--accent oo-tiny">{employee.seniority}</span>
                  </div>
                  <div className="oo-emp__role">{employee.role}</div>
                </div>
              </div>
              <p className="oo-small" style={{ lineHeight: 1.6, color: "#cbd5e1", margin: "0 0 10px" }}>
                {employee.bio}
              </p>
              <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 5 }}>
                Entregables
              </div>
              <div className="oo-row oo-row--wrap" style={{ marginBottom: 10 }}>
                {employee.deliverables.map((item) => (
                  <span key={item} className="oo-chip">
                    {item}
                  </span>
                ))}
              </div>
              <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 5 }}>
                Skills
              </div>
              <div className="oo-row oo-row--wrap">
                {employee.skills.map((skill) => (
                  <span key={skill} className="oo-chip oo-chip--accent">
                    {skill}
                  </span>
                ))}
              </div>
              {!company?.configured ? (
                <div className="oo-warn" style={{ marginTop: 12 }}>
                  <span>⚠️</span>
                  <span>
                    Sin proveedor de IA: este escritorio responderá con una plantilla del puesto. Configura{" "}
                    <code>ORYON_AI_API_KEY</code> para usar <strong>{employee.defaultModel}</strong>.
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`oo-msg ${message.role === "user" ? "oo-msg--user" : "oo-msg--bot"} ${
                message.error ? "oo-msg--error" : ""
              }`}
            >
              {message.role === "assistant" ? (
                <div className="oo-msg__meta">
                  <span>{employee.name}</span>
                  {message.model ? <span className="oo-mono">· {message.model}</span> : null}
                  {message.mode === "offline" ? <span className="oo-chip oo-chip--warn oo-tiny">demo</span> : null}
                  {message.mode === "error" ? <span className="oo-chip oo-chip--danger oo-tiny">error</span> : null}
                  <span>· {new Date(message.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              ) : null}

              {message.role === "assistant" ? (
                <RichText text={message.text} />
              ) : (
                <div style={{ whiteSpace: "pre-wrap" }}>{message.text}</div>
              )}
            </div>
          ))}

          {busy ? (
            <div className="oo-msg oo-msg--bot" style={{ alignSelf: "flex-start" }}>
              <span className="oo-typing">
                <i />
                <i />
                <i />
                <span style={{ marginLeft: 6 }}>{employee.name} está pensando con {effectiveModel}…</span>
              </span>
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        <div className="oo-foot">
          <div className="oo-chat__composer">
            <div className="oo-quick">
              {employee.skills.slice(0, 3).map((skill) => (
                <button
                  key={skill}
                  type="button"
                  disabled={busy}
                  onClick={() => void sendMessage(employee.id, `Ayúdame con ${skill.toLowerCase()} para el proyecto de la empresa. Dame un plan concreto.`)}
                >
                  {skill}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void sendMessage(employee.id, `Genera tu entregable principal: ${employee.deliverables[0]}.`, {
                    deliverable: true,
                  })
                }
              >
                ⚡ Entregable
              </button>
            </div>

            <div className="oo-chat__composer-row">
              <textarea
                className="oo-textarea"
                rows={2}
                placeholder={`Pide a ${employee.name} (${employee.role})…  Enter envía · Shift+Enter salto`}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
              />
              <button type="button" className="oo-btn oo-btn--primary" onClick={send} disabled={busy || !input.trim()}>
                {busy ? <Spinner /> : "Enviar"}
              </button>
            </div>

            <div className="oo-row" style={{ justifyContent: "space-between" }}>
              <label className="oo-row oo-tiny oo-muted" style={{ cursor: "pointer", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={deliverable}
                  onChange={(event) => setDeliverable(event.target.checked)}
                />
                Exigir artefacto final (código/documento completo)
              </label>
              <span className="oo-tiny oo-muted oo-mono">{effectiveModel}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
