import { useMemo, useState } from "react";
import { useOfficeStore } from "@/stores/office";
import {
  PROJECT_KIND_OPTIONS,
  type SprintArtifact,
  type SprintPlan,
} from "@/lib/office/types";
import {
  copyText,
  downloadFile,
  EmptyState,
  RichText,
  Spinner,
  StatusDot,
  slugify,
} from "./ui";

function buildSprintMarkdown(plan: SprintPlan, artifacts: Record<string, SprintArtifact>): string {
  const lines: string[] = [
    `# ${plan.name}`,
    "",
    `> ${plan.pitch}`,
    "",
    plan.summary,
    "",
    `**Tipo:** ${plan.kind} · **Tareas:** ${plan.tasks.length} · **Origen del plan:** ${plan.source}`,
    "",
    "## Objetivos",
    ...(plan.goals.length ? plan.goals.map((goal) => `- ${goal}`) : ["- —"]),
    "",
    "## Stack",
    ...(plan.stack.length ? plan.stack.map((item) => `- ${item}`) : ["- —"]),
    "",
    "## Riesgos",
    ...(plan.risks.length ? plan.risks.map((risk) => `- ${risk}`) : ["- —"]),
    "",
    "## Tareas y entregables",
  ];

  plan.tasks.forEach((task) => {
    lines.push(
      "",
      `### ${task.id.toUpperCase()} · ${task.title}`,
      `- Responsable: ${task.employeeName} (\`${task.employeeId}\`)`,
      `- Entregable: ${task.deliverable}`,
      `- Prioridad: ${task.priority} · Estimación: ${task.estimate}`,
      "",
      task.instructions,
    );
    const artifact = artifacts[task.id];
    if (artifact) {
      lines.push("", `#### Artefacto · ${artifact.model} · ${artifact.mode}`, "", artifact.text);
    }
  });

  return lines.join("\n");
}

function extractHtml(text: string): string | null {
  const fenced = /```(?:html|HTML)\s*\n([\s\S]*?)```/.exec(text);
  if (fenced && /<(?:!doctype|html|div|section)/i.test(fenced[1])) return fenced[1].trim();
  const loose = /(<!DOCTYPE[\s\S]*<\/html>)/i.exec(text);
  if (loose) return loose[1].trim();
  return null;
}

export function SprintStudio() {
  const sprint = useOfficeStore((state) => state.sprint);
  const setBrief = useOfficeStore((state) => state.setSprintBrief);
  const setKind = useOfficeStore((state) => state.setSprintKind);
  const planSprint = useOfficeStore((state) => state.planSprint);
  const toggleTask = useOfficeStore((state) => state.toggleTask);
  const selectAll = useOfficeStore((state) => state.selectAllTasks);
  const runSprint = useOfficeStore((state) => state.runSprint);
  const resetSprint = useOfficeStore((state) => state.resetSprint);
  const closePanel = useOfficeStore((state) => state.closePanel);
  const company = useOfficeStore((state) => state.company);
  const [preview, setPreview] = useState<{ title: string; html: string } | null>(null);

  const plan = sprint.plan;
  const selectedTasks = useMemo(
    () => plan?.tasks.filter((task) => sprint.selected.includes(task.id)) ?? [],
    [plan, sprint.selected],
  );

  const done = selectedTasks.filter((task) => sprint.status[task.id] === "done").length;
  const failed = selectedTasks.filter((task) => sprint.status[task.id] === "error").length;
  const finished = done + failed;
  const progress = selectedTasks.length ? Math.round((finished / selectedTasks.length) * 100) : 0;

  return (
    <div
      className="oo-modal-wrap"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closePanel();
      }}
    >
      <div className="oo-modal" role="dialog" aria-modal="true" aria-label="Sprint Studio">
        <header className="oo-head">
          <span className="oo-dock__icon">🛠️</span>
          <div className="oo-head__title">
            <h2>Sprint Studio</h2>
            <span>De la idea a una app o web entregable</span>
          </div>
          <div className="oo-head__spacer" />
          {plan ? (
            <>
              <span className="oo-chip oo-mono">
                {sprint.running ? "ejecutando…" : `${finished}/${selectedTasks.length} tareas`}
              </span>
              <span className="oo-chip">{plan.source === "ai" ? "plan IA" : "plantilla"}</span>
            </>
          ) : null}
          <button type="button" className="oo-close" onClick={closePanel} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <div className="oo-sprint">
          <aside className="oo-sprint__side oo-scroll">
            <div>
              <label className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em" }}>
                ¿Qué quieres construir?
              </label>
              <textarea
                className="oo-textarea"
                style={{ marginTop: 6, minHeight: 96 }}
                placeholder="Ej.: una web para vender mi bot de trading con Stripe, blog y panel de cliente. O una app de hábitos con notificaciones…"
                value={sprint.brief}
                onChange={(event) => setBrief(event.target.value)}
                disabled={sprint.running}
              />
            </div>

            <div className="oo-row oo-row--wrap" style={{ gap: 6 }}>
              {PROJECT_KIND_OPTIONS.map((kind) => (
                <button
                  key={kind.id}
                  type="button"
                  className={`oo-filter__btn ${sprint.kind === kind.id ? "oo-filter__btn--active" : ""}`}
                  onClick={() => setKind(kind.id)}
                  title={kind.hint}
                  disabled={sprint.running}
                >
                  {kind.label}
                </button>
              ))}
            </div>

            <div className="oo-row" style={{ gap: 8 }}>
              <button
                type="button"
                className="oo-btn oo-btn--primary"
                style={{ flex: 1 }}
                onClick={() => void planSprint()}
                disabled={sprint.planBusy || sprint.running || sprint.brief.trim().length < 3}
              >
                {sprint.planBusy ? <Spinner /> : "① Planificar sprint"}
              </button>
              {plan ? (
                <button type="button" className="oo-btn oo-btn--ghost" onClick={resetSprint} disabled={sprint.running}>
                  Nuevo
                </button>
              ) : null}
            </div>

            {sprint.notice ? (
              <div className="oo-warn">
                <span>ℹ️</span>
                <span>{sprint.notice}</span>
              </div>
            ) : null}

            {plan ? (
              <>
                <div className="oo-card">
                  <div className="oo-row" style={{ alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <h3 className="oo-card__title">{plan.name}</h3>
                      <p className="oo-small oo-muted" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>
                        {plan.pitch}
                      </p>
                    </div>
                  </div>
                  <div className="oo-row oo-row--wrap" style={{ marginTop: 9 }}>
                    {plan.stack.slice(0, 6).map((item) => (
                      <span key={item} className="oo-chip">
                        {item}
                      </span>
                    ))}
                  </div>
                  <details style={{ marginTop: 9 }}>
                    <summary className="oo-small" style={{ cursor: "pointer", color: "#8b9bb4" }}>
                      Resumen, objetivos y riesgos
                    </summary>
                    <div className="oo-small" style={{ marginTop: 8, lineHeight: 1.6, color: "#cbd5e1" }}>
                      <p style={{ margin: "0 0 8px" }}>{plan.summary}</p>
                      <div className="oo-tiny oo-muted">OBJETIVOS</div>
                      <ul style={{ margin: "4px 0 8px", paddingLeft: 18 }}>
                        {plan.goals.map((goal) => (
                          <li key={goal}>{goal}</li>
                        ))}
                      </ul>
                      <div className="oo-tiny oo-muted">RIESGOS</div>
                      <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                        {plan.risks.map((risk) => (
                          <li key={risk}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                  </details>
                </div>

                <div className="oo-row" style={{ gap: 8 }}>
                  <button type="button" className="oo-btn oo-btn--primary" style={{ flex: 1 }} onClick={() => void runSprint()} disabled={sprint.running || selectedTasks.length === 0}>
                    {sprint.running ? <Spinner /> : `② Ejecutar ${selectedTasks.length} tareas`}
                  </button>
                  <button type="button" className="oo-btn oo-btn--ghost oo-btn--sm" onClick={selectAll} disabled={sprint.running}>
                    {sprint.selected.length === plan.tasks.length ? "Quitar" : "Todas"}
                  </button>
                </div>

                <div>
                  <div className="oo-row" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                    <span className="oo-tiny oo-muted">{progress}% completado</span>
                    <span className="oo-tiny oo-muted">
                      {done} ok · {failed} error
                    </span>
                  </div>
                  <div className="oo-progress">
                    <div className="oo-progress__bar" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                <div>
                  {plan.tasks.map((task) => {
                    const status = sprint.status[task.id] ?? "idle";
                    const isSelected = sprint.selected.includes(task.id);
                    return (
                      <div
                        key={task.id}
                        className={`oo-task ${isSelected ? "oo-task--selected" : ""} ${status === "running" ? "oo-task--running" : ""}`}
                        onClick={() => {
                          if (!sprint.running) toggleTask(task.id);
                        }}
                      >
                        <button
                          type="button"
                          className={`oo-task__check ${isSelected ? "oo-task__check--on" : ""}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (!sprint.running) toggleTask(task.id);
                          }}
                          aria-label={isSelected ? "Quitar del sprint" : "Añadir al sprint"}
                        >
                          {isSelected ? "✓" : ""}
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="oo-task__title">
                            {task.title}
                          </div>
                          <div className="oo-tiny oo-muted" style={{ marginTop: 3 }}>
                            {task.employeeName} · {task.deliverable}
                          </div>
                          <div className="oo-task__meta">
                            <span className="oo-chip oo-tiny">{task.priority}</span>
                            <span className="oo-chip oo-tiny">{task.estimate}</span>
                            <span className="oo-chip oo-tiny">{task.id}</span>
                          </div>
                          {sprint.errors[task.id] ? (
                            <div className="oo-tiny" style={{ color: "#f87171", marginTop: 5 }}>
                              {sprint.errors[task.id]}
                            </div>
                          ) : null}
                        </div>
                        <StatusDot status={status} />
                      </div>
                    );
                  })}
                </div>

                <div className="oo-row oo-row--wrap">
                  <button
                    type="button"
                    className="oo-btn oo-btn--sm"
                    onClick={() => downloadFile(`${slugify(plan.name)}-sprint.md`, buildSprintMarkdown(plan, sprint.artifacts))}
                  >
                    Exportar .md
                  </button>
                  <button
                    type="button"
                    className="oo-btn oo-btn--sm"
                    onClick={() =>
                      downloadFile(
                        `${slugify(plan.name)}-sprint.json`,
                        JSON.stringify({ plan, artifacts: sprint.artifacts }, null, 2),
                        "application/json",
                      )
                    }
                  >
                    Exportar .json
                  </button>
                </div>
              </>
            ) : null}
          </aside>

          <main className="oo-sprint__main oo-scroll">
            {!plan ? (
              <div>
                <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>Un equipo completo para tu idea</h3>
                <p className="oo-small oo-muted" style={{ marginTop: 0, lineHeight: 1.6, maxWidth: 640 }}>
                  El Product Manager reparte el trabajo entre los {company?.totals.employees ?? "26"} empleados de la
                  empresa. Cada tarea la ejecuta el especialista con su propio modelo de IA. Puedes revisar, quitar
                  tareas y ejecutar solo lo que necesites.
                </p>

                <div className="oo-grid oo-grid--cards" style={{ marginTop: 16 }}>
                  {[
                    ["① Planificar", "Describe el encargo y elige el tipo. Atlas (Product Manager) genera alcance, stack, riesgos y tareas."],
                    ["② Ejecutar", "Cada tarea se envía al empleado responsable con su modelo. Dos en paralelo para no saturar la pasarela."],
                    ["③ Entregar", "Recibes artefactos en Markdown: PRD, wireframes, código HTML/Next.js, API, tests y runbook."],
                    ["④ Exportar", "Descarga el sprint completo en .md o .json, o abre el HTML generado para verlo en el navegador."],
                  ].map(([title, text]) => (
                    <div className="oo-card" key={title}>
                      <div className="oo-card__title">{title}</div>
                      <p className="oo-small oo-muted" style={{ margin: "6px 0 0", lineHeight: 1.6 }}>
                        {text}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="oo-divider" />

                <div className="oo-tiny oo-muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 8 }}>
                  Departamentos que entran según el proyecto
                </div>
                <div className="oo-row oo-row--wrap">
                  {(company?.departments ?? []).map((department) => (
                    <span key={department.id} className="oo-chip">
                      {department.emoji} {department.short}
                    </span>
                  ))}
                </div>
              </div>
            ) : selectedTasks.length === 0 ? (
              <EmptyState icon="🗂️" title="No hay tareas seleccionadas">
                Marca al menos una tarea en la columna izquierda.
              </EmptyState>
            ) : (
              <div>
                {selectedTasks.map((task) => {
                  const artifact = sprint.artifacts[task.id];
                  const status = sprint.status[task.id] ?? "idle";

                  if (!artifact) {
                    return (
                      <div className="oo-artifact" key={task.id}>
                        <div className="oo-artifact__head">
                          <StatusDot status={status} />
                          <strong style={{ color: "#e2e8f0", flex: 1, minWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{task.id.toUpperCase()} · {task.title}</strong>
                          <div className="oo-spacer" />
                          {status === "running" ? (
                            <span className="oo-typing">
                              <Spinner />
                              <span>{task.employeeName} trabajando…</span>
                            </span>
                          ) : status === "error" ? (
                            <span className="oo-chip oo-chip--danger">error</span>
                          ) : (
                            <span className="oo-chip">pendiente</span>
                          )}
                        </div>
                        <div style={{ padding: "12px" }}>
                          {status === "error" ? (
                            <div className="oo-error">{sprint.errors[task.id] ?? "Error al generar el entregable."}</div>
                          ) : (
                            <p className="oo-small oo-muted" style={{ margin: 0, lineHeight: 1.6 }}>
                              {task.instructions}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  }

                  const html = extractHtml(artifact.text);

                  return (
                    <div className="oo-artifact" key={task.id}>
                      <div className="oo-artifact__head">
                        <span className="oo-status-dot oo-status-dot--done" />
                        <strong style={{ color: "#e2e8f0", flex: 1, minWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{task.title}</strong>
                        <span className="oo-chip oo-tiny">{artifact.employeeName}</span>
                        <span className="oo-chip oo-mono oo-tiny">🧠 {artifact.model}</span>
                        {artifact.mode === "offline" ? <span className="oo-chip oo-chip--warn oo-tiny">demo</span> : null}
                        <div className="oo-spacer" style={{ display: "none" }} />
                        <button
                          type="button"
                          className="oo-btn oo-btn--ghost oo-btn--sm"
                          onClick={() => copyText(artifact.text)}
                        >
                          Copiar
                        </button>
                        {html ? (
                          <>
                            <button
                              type="button"
                              className="oo-btn oo-btn--sm"
                              onClick={() => setPreview({ title: task.title, html })}
                            >
                              Ver HTML
                            </button>
                            <button
                              type="button"
                              className="oo-btn oo-btn--sm"
                              onClick={() => downloadFile(`${slugify(task.title)}.html`, html, "text/html;charset=utf-8")}
                            >
                              .html
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          className="oo-btn oo-btn--ghost oo-btn--sm"
                          onClick={() => downloadFile(`${slugify(task.title)}.md`, artifact.text)}
                        >
                          .md
                        </button>
                      </div>
                      <div className="oo-artifact__body oo-scroll">
                        <RichText text={artifact.text} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </div>

        {preview ? (
          <div
            className="oo-modal-wrap"
            style={{ zIndex: 1600 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPreview(null);
            }}
          >
            <div className="oo-modal" style={{ width: "min(1180px, 96vw)", height: "88vh" }}>
              <header className="oo-head">
                <span className="oo-dock__icon">🌐</span>
                <div className="oo-head__title">
                  <h2>{preview.title}</h2>
                  <span>Vista previa aislada del HTML generado</span>
                </div>
                <div className="oo-head__spacer" />
                <button
                  type="button"
                  className="oo-btn oo-btn--sm"
                  onClick={() => downloadFile(`${slugify(preview.title)}.html`, preview.html, "text/html;charset=utf-8")}
                >
                  Descargar .html
                </button>
                <button type="button" className="oo-close" onClick={() => setPreview(null)} aria-label="Cerrar vista previa">
                  ✕
                </button>
              </header>
              <iframe
                title={preview.title}
                srcDoc={preview.html}
                sandbox="allow-forms"
                style={{ flex: 1, width: "100%", border: 0, background: "#0a0f1a" }}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
