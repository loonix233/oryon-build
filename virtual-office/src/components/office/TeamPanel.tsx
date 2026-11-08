import { useMemo, useState } from "react";
import { useOfficeStore, modelFor } from "@/stores/office";
import type { DepartmentId, Employee } from "@/lib/office/types";
import { Avatar, EmptyState, Spinner } from "./ui";

export function TeamPanel() {
  const company = useOfficeStore((state) => state.company);
  const companyError = useOfficeStore((state) => state.companyError);
  const loading = useOfficeStore((state) => state.loadingCompany);
  const loadCompany = useOfficeStore((state) => state.loadCompany);
  const closePanel = useOfficeStore((state) => state.closePanel);
  const openPanel = useOfficeStore((state) => state.openPanel);
  const openDesk = useOfficeStore((state) => state.openDesk);
  const modelOverrides = useOfficeStore((state) => state.modelOverrides);

  const [filter, setFilter] = useState<DepartmentId | "all">("all");
  const [search, setSearch] = useState("");

  const employees = company?.employees ?? [];

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return employees.filter((employee) => {
      if (filter !== "all" && employee.department !== filter) return false;
      if (!needle) return true;
      return [employee.name, employee.role, employee.departmentName, ...employee.skills]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [employees, filter, search]);

  const groups = useMemo(() => {
    if (!company) return [];
    return company.departments
      .map((department) => ({
        department,
        people: filtered.filter((employee) => employee.department === department.id),
      }))
      .filter((group) => group.people.length > 0);
  }, [company, filtered]);

  return (
    <aside className="oo-drawer">
      <header className="oo-head">
        <div className="oo-head__title">
          <h2>Oryon Software Company</h2>
          <span>
            {company
              ? `${company.totals.employees} empleados · ${company.totals.departments} departamentos · ${company.totals.models} modelos`
              : "Organigrama"}
          </span>
        </div>
        <div className="oo-head__spacer" />
        <button type="button" className="oo-btn oo-btn--sm" onClick={() => openPanel("models")}>
          Modelos
        </button>
        <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
          ✕
        </button>
      </header>

      <div className="oo-body oo-body--padded">
        {loading && !company ? (
          <EmptyState icon="⏳" title="Cargando organigrama…">
            <Spinner />
          </EmptyState>
        ) : null}

        {companyError && !company ? (
          <div className="oo-error">
            {companyError}
            <button type="button" className="oo-btn oo-btn--sm" style={{ marginTop: 8 }} onClick={() => void loadCompany()}>
              Reintentar
            </button>
          </div>
        ) : null}

        {company ? (
          <>
            <div className="oo-row" style={{ marginBottom: 12, gap: 8 }}>
              <input
                className="oo-input"
                placeholder="Buscar por nombre, rol o skill…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="oo-filter">
              <button
                type="button"
                className={`oo-filter__btn ${filter === "all" ? "oo-filter__btn--active" : ""}`}
                onClick={() => setFilter("all")}
              >
                Todos ({employees.length})
              </button>
              {company.departments.map((department) => {
                const count = employees.filter((employee) => employee.department === department.id).length;
                if (!count) return null;
                return (
                  <button
                    key={department.id}
                    type="button"
                    className={`oo-filter__btn ${filter === department.id ? "oo-filter__btn--active" : ""}`}
                    onClick={() => setFilter(department.id)}
                    style={filter === department.id ? { borderColor: `${department.color}88`, color: department.color } : undefined}
                  >
                    {department.emoji} {department.short} ({count})
                  </button>
                );
              })}
            </div>

            {filter !== "all" && company.departments.find((department) => department.id === filter) ? (
              <div className="oo-card" style={{ marginBottom: 16 }}>
                {(() => {
                  const department = company.departments.find((entry) => entry.id === filter)!;
                  return (
                    <>
                      <div className="oo-row">
                        <strong style={{ fontSize: 13 }}>
                          {department.emoji} {department.name}
                        </strong>
                      </div>
                      <p className="oo-small oo-muted" style={{ margin: "6px 0 8px" }}>
                        {department.mission}
                      </p>
                      <div className="oo-row oo-row--wrap">
                        {department.services.map((service) => (
                          <span key={service} className="oo-chip">
                            {service}
                          </span>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : null}

            {groups.length === 0 ? (
              <EmptyState icon="🔍" title="Sin resultados">
                Prueba con otro nombre o departamento.
              </EmptyState>
            ) : null}

            {groups.map((group) => (
              <section className="oo-section" key={group.department.id}>
                <div className="oo-section__head">
                  <span style={{ fontSize: 14 }}>{group.department.emoji}</span>
                  <h3 style={{ color: group.department.color }}>{group.department.name}</h3>
                  <span className="oo-chip oo-tiny">{group.people.length}</span>
                  <span className="oo-line" />
                </div>
                <div className="oo-grid oo-grid--cards">
                  {group.people.map((employee) => (
                    <EmployeeCard
                      key={employee.id}
                      employee={employee}
                      model={modelFor(employee, modelOverrides)}
                      onOpen={() => openDesk(employee.id)}
                    />
                  ))}
                </div>
              </section>
            ))}

            <p className="oo-small oo-muted" style={{ marginTop: 8 }}>
              {company.preset === "openai"
                ? "Preset OpenAI: cualquier pasarela compatible con /chat/completions sirve."
                : `Preset de modelos: ${company.preset}.`}{" "}
              {company.configured
                ? "Pulsa una tarjeta para hablar con ese empleado usando su modelo."
                : "Sin clave de IA: los empleados responderán en modo demo hasta que configures el proveedor."}
            </p>
          </>
        ) : null}
      </div>
    </aside>
  );
}

function EmployeeCard({
  employee,
  model,
  onOpen,
}: {
  employee: Employee;
  model: string;
  onOpen: () => void;
}) {
  return (
    <article className="oo-card oo-card--interactive" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") onOpen();
    }}>
      <div className="oo-emp">
        <Avatar emoji={employee.emoji} color={employee.departmentColor} />
        <div className="oo-emp__meta">
          <div className="oo-emp__name">
            {employee.name}
            {employee.seniority === "lead" ? (
              <span className="oo-chip oo-chip--accent oo-tiny">lead</span>
            ) : null}
          </div>
          <div className="oo-emp__role">{employee.role}</div>
        </div>
      </div>
      <p className="oo-emp__bio">{employee.bio}</p>
      <div className="oo-emp__foot">
        <span className="oo-chip oo-mono" title="Modelo que ejecuta este puesto">
          🧠 {model}
        </span>
        {employee.deliverables.slice(0, 1).map((deliverable) => (
          <span key={deliverable} className="oo-chip oo-tiny">
            {deliverable}
          </span>
        ))}
      </div>
    </article>
  );
}
