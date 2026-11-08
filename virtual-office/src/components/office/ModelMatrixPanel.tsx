import { useState } from "react";
import { modelFor, useOfficeStore } from "@/stores/office";
import { Avatar, Spinner } from "./ui";

export function ModelMatrixPanel() {
  const company = useOfficeStore((state) => state.company);
  const closePanel = useOfficeStore((state) => state.closePanel);
  const setModel = useOfficeStore((state) => state.setModel);
  const overrides = useOfficeStore((state) => state.modelOverrides);
  const loadCompany = useOfficeStore((state) => state.loadCompany);
  const loading = useOfficeStore((state) => state.loadingCompany);

  const [bulk, setBulk] = useState("");

  if (!company) {
    return (
      <aside className="oo-drawer">
        <header className="oo-head">
          <div className="oo-head__title">
            <h2>Matriz de modelos</h2>
            <span>Cargando…</span>
          </div>
          <div className="oo-head__spacer" />
          <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
            ✕
          </button>
        </header>
        <div className="oo-body">
          <div className="oo-empty">
            {loading ? <Spinner /> : null}
            <span>{loading ? "Cargando organigrama…" : "Sin datos del organigrama."}</span>
            {!loading ? (
              <button type="button" className="oo-btn oo-btn--sm" onClick={() => void loadCompany()}>
                Reintentar
              </button>
            ) : null}
          </div>
        </div>
      </aside>
    );
  }

  const catalogIds = Array.from(
    new Set([...company.presetModels, ...company.models.map((model) => model.id)]),
  );

  return (
    <aside className="oo-drawer oo-drawer--wide">
      <header className="oo-head">
        <div className="oo-head__title">
          <h2>Matriz de modelos IA</h2>
          <span>
            {company.totals.employees} puestos · preset {company.preset} ·{" "}
            {company.provider?.configured ? `pasarela ${company.provider.host}` : "sin clave"}
          </span>
        </div>
        <div className="oo-head__spacer" />
        <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <div className="oo-body oo-body--padded">
        <div className="oo-card" style={{ marginBottom: 14 }}>
          <strong style={{ fontSize: 13 }}>Cada puesto ejecuta su propio modelo</strong>
          <p className="oo-small oo-muted" style={{ margin: "6px 0 10px", lineHeight: 1.55 }}>
            El modelo se elige por empleado. Lo que escribas aquí se guarda en este navegador y se envía con cada
            petición; el servidor lo usa para esa llamada. Si lo dejas vacío, se aplica el modelo por defecto del
            puesto.
          </p>
          <div className="oo-row oo-row--wrap">
            <input
              className="oo-input"
              list="oo-model-catalog"
              placeholder="Modelo para todos (ej. gpt-4.1-mini)"
              value={bulk}
              onChange={(event) => setBulk(event.target.value)}
              style={{ maxWidth: 280 }}
            />
            <button
              type="button"
              className="oo-btn"
              disabled={!bulk.trim()}
              onClick={() => {
                const value = bulk.trim();
                company.employees.forEach((employee) => setModel(employee.id, value));
                setBulk("");
              }}
            >
              Aplicar a todos
            </button>
            <button
              type="button"
              className="oo-btn oo-btn--ghost"
              onClick={() => company.employees.forEach((employee) => setModel(employee.id, ""))}
            >
              Restablecer
            </button>
            <div className="oo-spacer" />
            <span className="oo-chip">{Object.values(overrides).filter(Boolean).length} overrides</span>
          </div>
          <datalist id="oo-model-catalog">
            {catalogIds.map((id) => (
              <option key={id} value={id} />
            ))}
          </datalist>
        </div>

        {!company.configured ? (
          <div className="oo-warn" style={{ marginBottom: 14 }}>
            <span>⚠️</span>
            <span>
              No hay proveedor configurado. Define <code>ORYON_AI_BASE_URL</code> y <code>ORYON_AI_API_KEY</code> en{" "}
              <code>.env</code> y reinicia <code>npm run dev</code>. Mientras tanto, la oficina funciona en modo demo.
            </span>
          </div>
        ) : null}

        {company.departments.map((department) => {
          const people = company.employees.filter((employee) => employee.department === department.id);
          if (!people.length) return null;
          return (
            <section key={department.id} style={{ marginBottom: 16 }}>
              <div className="oo-section__head">
                <span>{department.emoji}</span>
                <h3 style={{ color: department.color }}>{department.name}</h3>
                <span className="oo-line" />
              </div>
              {people.map((employee) => {
                const value = overrides[employee.id] ?? "";
                return (
                  <div className="oo-modelrow" key={employee.id}>
                    <div className="oo-row" style={{ minWidth: 0 }}>
                      <Avatar emoji={employee.emoji} color={employee.departmentColor} size={30} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 600 }}>{employee.name}</div>
                        <div className="oo-tiny oo-muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {employee.role}
                        </div>
                      </div>
                    </div>

                    <input
                      className="oo-input oo-mono"
                      style={{ padding: "6px 9px", fontSize: 11 }}
                      list="oo-model-catalog"
                      placeholder={employee.defaultModel}
                      value={value}
                      onChange={(event) => setModel(employee.id, event.target.value)}
                      title={`Por defecto: ${employee.defaultModel}`}
                    />

                    <button
                      type="button"
                      className="oo-btn oo-btn--ghost oo-btn--sm"
                      disabled={!value}
                      onClick={() => setModel(employee.id, "")}
                      title="Usar el modelo por defecto"
                    >
                      ↺
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}

        <p className="oo-small oo-muted">
          Modelos en uso ahora: {new Set(company.employees.map((employee) => modelFor(employee, overrides))).size} de{" "}
          {company.totals.employees} puestos. Los nombres deben existir en tu pasarela; si uno falla, el escritorio
          mostrará el error del proveedor y podrás cambiarlo aquí.
        </p>
      </div>
    </aside>
  );
}
