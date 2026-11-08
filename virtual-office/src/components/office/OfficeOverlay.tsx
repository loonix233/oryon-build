import { useEffect } from "react";
import "@/styles/office.css";
import { useOfficeStore } from "@/stores/office";
import { EmployeeDesk } from "./EmployeeDesk";
import { MarketsDesk } from "./MarketsDesk";
import { ModelMatrixPanel } from "./ModelMatrixPanel";
import { SprintStudio } from "./SprintStudio";
import { TeamPanel } from "./TeamPanel";

/**
 * Capa de interfaz de la empresa sobre el canvas 3D.
 * El dock siempre está visible; el resto son paneles bajo demanda.
 */
export function OfficeOverlay() {
  const company = useOfficeStore((state) => state.company);
  const companyError = useOfficeStore((state) => state.companyError);
  const loadCompany = useOfficeStore((state) => state.loadCompany);
  const panel = useOfficeStore((state) => state.panel);
  const openPanel = useOfficeStore((state) => state.openPanel);
  const notice = useOfficeStore((state) => state.notice);
  const setNotice = useOfficeStore((state) => state.setNotice);

  useEffect(() => {
    if (!company) void loadCompany();
  }, [company, loadCompany]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 9000);
    return () => window.clearTimeout(timer);
  }, [notice, setNotice]);

  const configured = company?.configured ?? false;
  const statusText = company
    ? configured
      ? "IA conectada"
      : "Modo demo"
    : companyError
      ? "Servidor no disponible"
      : "Conectando…";

  const dotClass = company ? (configured ? "oo-dot oo-dot--on" : "oo-dot oo-dot--warn") : "oo-dot";

  return (
    <div className="oo-layer">
      <div className="oo-dock">
        <div
          className="oo-dock__status"
          title={
            company?.provider?.host
              ? `Pasarela: ${company.provider.host}`
              : "Define ORYON_AI_BASE_URL y ORYON_AI_API_KEY"
          }
        >
          <span className={dotClass} />
          <span>{statusText}</span>
          {company ? <span style={{ color: "#475569" }}>· {company.totals.employees} empleados</span> : null}
        </div>

        <button
          type="button"
          className={`oo-dock__btn ${panel === "team" ? "oo-dock__btn--active" : ""}`}
          onClick={() => openPanel("team")}
        >
          <span className="oo-dock__icon">👥</span>
          <span className="oo-dock__text">
            <strong>Equipo</strong>
            <small>17 departamentos</small>
          </span>
        </button>

        <button
          type="button"
          className={`oo-dock__btn ${panel === "sprint" ? "oo-dock__btn--active" : ""}`}
          onClick={() => openPanel("sprint")}
        >
          <span className="oo-dock__icon">🛠️</span>
          <span className="oo-dock__text">
            <strong>Sprint Studio</strong>
            <small>Crear app o web</small>
          </span>
        </button>

        <button
          type="button"
          className={`oo-dock__btn ${panel === "markets" ? "oo-dock__btn--active" : ""}`}
          onClick={() => openPanel("markets")}
        >
          <span className="oo-dock__icon">📈</span>
          <span className="oo-dock__text">
            <strong>Mesa Quant</strong>
            <small>Crypto & bolsa</small>
          </span>
        </button>

        <button
          type="button"
          className={`oo-dock__btn ${panel === "models" ? "oo-dock__btn--active" : ""}`}
          onClick={() => openPanel("models")}
        >
          <span className="oo-dock__icon">🧠</span>
          <span className="oo-dock__text">
            <strong>Modelos IA</strong>
            <small>Un modelo por puesto</small>
          </span>
        </button>
      </div>

      {panel === "team" || panel === "desk" || panel === "models" ? (
        <div
          className="oo-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) useOfficeStore.getState().closePanel();
          }}
        />
      ) : null}

      {panel === "team" ? <TeamPanel /> : null}
      {panel === "desk" ? <EmployeeDesk /> : null}
      {panel === "sprint" ? <SprintStudio /> : null}
      {panel === "markets" ? <MarketsDesk /> : null}
      {panel === "models" ? <ModelMatrixPanel /> : null}

      {notice ? (
        <div
          style={{
            position: "fixed",
            left: 16,
            bottom: 16,
            maxWidth: 420,
            zIndex: 1500,
            pointerEvents: "auto",
          }}
        >
          <div className="oo-warn" style={{ background: "rgba(7,12,22,.95)", backdropFilter: "blur(10px)" }}>
            <span>ℹ️</span>
            <div style={{ flex: 1 }}>{notice}</div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{ background: "transparent", border: 0, color: "inherit", cursor: "pointer" }}
              aria-label="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}

      {companyError ? (
        <div
          style={{
            position: "fixed",
            left: 16,
            bottom: 16,
            maxWidth: 460,
            zIndex: 1500,
            pointerEvents: "auto",
          }}
        >
          <div className="oo-error">
            <strong>No se pudo cargar la empresa.</strong>
            <div style={{ marginTop: 4 }}>{companyError}</div>
            <button type="button" className="oo-btn oo-btn--sm" style={{ marginTop: 8 }} onClick={() => void loadCompany()}>
              Reintentar
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
