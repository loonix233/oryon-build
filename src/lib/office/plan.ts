/**
 * Planificación de sprints de la empresa.
 *
 * El plan es un contrato entre la UI y los empleados: cada tarea apunta a un
 * empleado real y a un entregable concreto. Sirve tanto para generar una web o
 * una app como para un bot de trading. Si la IA falla, hay un plan base
 * determinista por tipo de proyecto.
 */

import {
  EMPLOYEES,
  type DepartmentId,
  getEmployee,
  type OfficeEmployee,
} from "@/lib/office/company";

export type ProjectKind = "web" | "app" | "saas" | "api" | "bot" | "custom";

export interface SprintTask {
  id: string;
  title: string;
  department: DepartmentId;
  employeeId: string;
  employeeName: string;
  deliverable: string;
  instructions: string;
  priority: "alta" | "media" | "baja";
  estimate: string;
  dependsOn: string[];
}

export interface SprintPlan {
  name: string;
  pitch: string;
  summary: string;
  kind: ProjectKind;
  goals: string[];
  stack: string[];
  risks: string[];
  tasks: SprintTask[];
  createdAt: number;
  source: "ai" | "template";
}

export const PROJECT_KINDS: Array<{ id: ProjectKind; label: string; hint: string }> = [
  { id: "web", label: "Web / Landing", hint: "Web de marketing, portfolio o producto con formulario y SEO." },
  { id: "app", label: "App móvil", hint: "iOS/Android con login, datos y notificaciones." },
  { id: "saas", label: "SaaS", hint: "Producto con cuentas, suscripción, panel y API." },
  { id: "api", label: "API / Backend", hint: "Servicio HTTP con datos, auth y despliegue." },
  { id: "bot", label: "Bot de trading", hint: "Crypto/bolsa: señal, riesgo, ejecución y alertas." },
  { id: "custom", label: "Otro", hint: "Describe el proyecto y la IA reparte el trabajo." },
];

function employeeFor(department: DepartmentId, preferredId?: string): OfficeEmployee {
  if (preferredId) {
    const preferred = getEmployee(preferredId);
    if (preferred && preferred.department === department) return preferred;
  }
  return (
    EMPLOYEES.find((employee) => employee.department === department && employee.seniority === "lead") ??
    EMPLOYEES.find((employee) => employee.department === department) ??
    EMPLOYEES[0]
  );
}

interface TaskSeed {
  title: string;
  department: DepartmentId;
  employeeId: string;
  deliverable: string;
  instructions: string;
  priority?: "alta" | "media" | "baja";
  estimate?: string;
  dependsOn?: number[];
}

const TEMPLATES: Record<ProjectKind, { name: string; pitch: string; summary: string; stack: string[]; seeds: TaskSeed[] }> = {
  web: {
    name: "Lanzamiento web",
    pitch: "Una web que explica el producto, convence y captura leads.",
    summary:
      "De la propuesta de valor al despliegue: copy, wireframe, implementación Next.js, SEO y analítica.",
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "Vercel", "Plausible"],
    seeds: [
      {
        title: "PRD corto y propuesta de valor",
        department: "product",
        employeeId: "atlas",
        deliverable: "PRD de una página",
        instructions:
          "Define audiencia, problema, promesa, secciones de la web, CTA principal y métrica de éxito. Incluye qué queda fuera.",
        priority: "alta",
        estimate: "S",
      },
      {
        title: "Wireframe y jerarquía de secciones",
        department: "design",
        employeeId: "iris",
        deliverable: "Wireframe textual",
        instructions:
          "Describe sección a sección (hero, prueba social, features, precios, FAQ, CTA), con copy de interfaz y estados móvil/desktop.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Copy de conversión y SEO on-page",
        department: "growth",
        employeeId: "boost",
        deliverable: "Copy final + metadatos",
        instructions:
          "Escribe titular, subtítulo, bullets, CTAs, meta title/description, H1-H3 y palabras clave. Sin promesas legales dudosas.",
        priority: "alta",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "Implementación de la landing",
        department: "frontend",
        employeeId: "lumen",
        deliverable: "HTML/CSS autónomo y estructura Next.js",
        instructions:
          "Entrega una página HTML completa con CSS embebido (sin dependencias externas), responsive, accesible y con formulario funcional simulado. Indica cómo portarla a Next.js.",
        priority: "alta",
        estimate: "M",
        dependsOn: [1, 2],
      },
      {
        title: "Sistema visual mínimo",
        department: "design",
        employeeId: "vega",
        deliverable: "Tokens y componentes",
        instructions:
          "Define paleta, tipografía, espaciado, radios, sombras y estados de botón/formulario en CSS variables.",
        priority: "media",
        estimate: "S",
      },
      {
        title: "QA, accesibilidad y rendimiento",
        department: "qa",
        employeeId: "probe",
        deliverable: "Checklist de pruebas",
        instructions:
          "Casos funcionales, responsive, teclado, contraste, enlaces, formulario y presupuesto de Core Web Vitals.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
      {
        title: "Despliegue y analítica",
        department: "devops",
        employeeId: "pipeline",
        deliverable: "Runbook de despliegue",
        instructions:
          "Pasos para publicar, variables de entorno, dominio, HTTPS, analítica sin cookies si aplica y rollback.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
    ],
  },
  app: {
    name: "App móvil v1",
    pitch: "Una app multiplataforma con cuentas, datos y notificaciones.",
    summary: "Descubrimiento, UX, React Native, API, auth, QA y publicación en stores.",
    stack: ["React Native", "Expo", "TypeScript", "Node.js", "Postgres", "EAS"],
    seeds: [
      {
        title: "Alcance del MVP",
        department: "product",
        employeeId: "atlas",
        deliverable: "PRD móvil",
        instructions:
          "Define usuario, jobs-to-be-done, 3 flujos críticos, pantallas, fuera de alcance y métrica de activación.",
        priority: "alta",
        estimate: "S",
      },
      {
        title: "Flujos y pantallas",
        department: "design",
        employeeId: "iris",
        deliverable: "Wireframes por pantalla",
        instructions:
          "Detalla navegación, estados vacíos, errores, permisos y comportamiento offline. Copy incluido.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Arquitectura React Native",
        department: "mobile",
        employeeId: "nativa",
        deliverable: "Estructura del proyecto",
        instructions:
          "Propón carpetas, navegación, estado, almacenamiento local, push, deep links y estrategia de build con EAS.",
        priority: "alta",
        estimate: "M",
        dependsOn: [1],
      },
      {
        title: "API y modelo de datos",
        department: "backend",
        employeeId: "forge",
        deliverable: "Contrato OpenAPI + esquema",
        instructions:
          "Endpoints, payloads, errores, paginación y tablas. Incluye autenticación con refresh tokens.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Autenticación y sesión",
        department: "backend",
        employeeId: "circuit",
        deliverable: "Diseño de auth",
        instructions:
          "Flujo de registro/login, verificación, recuperación, refresh, revocación y almacenamiento seguro en móvil.",
        priority: "alta",
        estimate: "S",
        dependsOn: [3],
      },
      {
        title: "Plan de pruebas y release",
        department: "qa",
        employeeId: "probe",
        deliverable: "Matriz de pruebas",
        instructions:
          "Dispositivos objetivo, casos E2E, interrupciones, red lenta, offline y checklist de revisión de stores.",
        priority: "media",
        estimate: "S",
        dependsOn: [2],
      },
      {
        title: "Publicación y observabilidad",
        department: "devops",
        employeeId: "pipeline",
        deliverable: "Pipeline de releases",
        instructions:
          "Builds, canales, versionado, crash reporting, métricas de arranque y rollback.",
        priority: "media",
        estimate: "S",
        dependsOn: [2],
      },
    ],
  },
  saas: {
    name: "SaaS de cero a beta",
    pitch: "Producto con cuentas, planes, panel y API listo para primeros clientes.",
    summary: "Producto, auth, datos, frontend, seguridad, pricing, QA y lanzamiento.",
    stack: ["Next.js", "TypeScript", "Postgres", "Prisma", "Stripe", "Vercel"],
    seeds: [
      {
        title: "Definición del producto y ICP",
        department: "direction",
        employeeId: "nova",
        deliverable: "Documento de apuesta",
        instructions:
          "Define cliente ideal, problema caro, alternativa actual, propuesta, modelo de negocio y métrica norte.",
        priority: "alta",
        estimate: "S",
      },
      {
        title: "PRD y criterios de aceptación",
        department: "product",
        employeeId: "atlas",
        deliverable: "PRD ejecutable",
        instructions:
          "Épicas, historias, criterios dados/cuando/entonces, roles y permisos, estados y analítica.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Modelo de datos y API",
        department: "backend",
        employeeId: "forge",
        deliverable: "Esquema + OpenAPI",
        instructions:
          "Tablas multi-tenant, índices, migraciones, endpoints, validación, errores e idempotencia.",
        priority: "alta",
        estimate: "M",
        dependsOn: [1],
      },
      {
        title: "Pantallas clave del panel",
        department: "frontend",
        employeeId: "lumen",
        deliverable: "Componentes y rutas",
        instructions:
          "Layout, navegación, tabla con filtros, formularios, estados de carga/error/vacío y accesibilidad.",
        priority: "alta",
        estimate: "M",
        dependsOn: [1],
      },
      {
        title: "Seguridad y multi-tenancy",
        department: "security",
        employeeId: "sentinel",
        deliverable: "Threat model",
        instructions:
          "Aislamiento de datos, autorización por rol, rate limits, secretos, auditoría y respuesta a incidentes.",
        priority: "alta",
        estimate: "S",
        dependsOn: [2],
      },
      {
        title: "Pricing y unit economics",
        department: "finance",
        employeeId: "audit",
        deliverable: "Modelo financiero",
        instructions:
          "Planes, coste por cliente, margen, break-even y escenarios conservador/base/optimista con supuestos.",
        priority: "media",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Plan de lanzamiento beta",
        department: "growth",
        employeeId: "boost",
        deliverable: "Plan de 30 días",
        instructions:
          "Canal, mensaje, lista de espera, onboarding, emails y métricas. Presupuesto realista.",
        priority: "media",
        estimate: "S",
        dependsOn: [1],
      },
      {
        title: "QA y criterios de salida",
        department: "qa",
        employeeId: "probe",
        deliverable: "Plan de pruebas",
        instructions:
          "Casos críticos, permisos, pagos, datos límite y definición de 'listo para beta'.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
    ],
  },
  api: {
    name: "API de producción",
    pitch: "Servicio HTTP documentado, seguro y observable.",
    summary: "Contrato, datos, implementación, seguridad, pruebas, docs y despliegue.",
    stack: ["Node.js", "TypeScript", "Postgres", "OpenAPI", "Docker", "GitHub Actions"],
    seeds: [
      {
        title: "Contrato OpenAPI",
        department: "backend",
        employeeId: "forge",
        deliverable: "OpenAPI 3.1",
        instructions:
          "Recursos, endpoints, códigos de error, paginación, filtros, idempotencia y ejemplos request/response.",
        priority: "alta",
        estimate: "M",
      },
      {
        title: "Modelo de datos e índices",
        department: "backend",
        employeeId: "schema",
        deliverable: "DDL y plan de consultas",
        instructions:
          "Tablas, relaciones, índices por patrón de acceso y migración inicial.",
        priority: "alta",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "Autenticación y autorización",
        department: "security",
        employeeId: "sentinel",
        deliverable: "Diseño de authz",
        instructions:
          "API keys/OAuth, scopes, rate limiting, auditoría y rotación de secretos.",
        priority: "alta",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "Implementación de referencia",
        department: "backend",
        employeeId: "circuit",
        deliverable: "Código de endpoints",
        instructions:
          "Implementa 2 endpoints completos con validación, errores, tests y manejo de reintentos.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0, 1],
      },
      {
        title: "Pruebas de contrato y carga",
        department: "qa",
        employeeId: "probe",
        deliverable: "Suite de pruebas",
        instructions:
          "Casos válidos, inválidos, límites, concurrencia y criterios de rendimiento p95.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
      {
        title: "Documentación para consumidores",
        department: "docs",
        employeeId: "scribe",
        deliverable: "Guía + referencia",
        instructions:
          "Quickstart copiable, autenticación, errores frecuentes y changelog.",
        priority: "media",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "CI/CD y observabilidad",
        department: "devops",
        employeeId: "pipeline",
        deliverable: "Pipeline y alertas",
        instructions:
          "Build, tests, migraciones, healthcheck, métricas, logs y rollback.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
    ],
  },
  bot: {
    name: "Bot de trading disciplinado",
    pitch: "Señal, riesgo y ejecución separados, medibles y con invalidación.",
    summary:
      "Mesa quant completa: hipótesis, datos, backtest, riesgo, ejecución, seguridad y operación.",
    stack: ["Python", "Pandas", "Binance/MT5", "Postgres", "Telegram", "Docker"],
    seeds: [
      {
        title: "Tesis y reglas de la estrategia",
        department: "quant",
        employeeId: "quant",
        deliverable: "Documento de estrategia",
        instructions:
          "Hipótesis, universo, timeframe, señal de entrada/salida, filtros, costes e invalidación. Sin promesas de rentabilidad.",
        priority: "alta",
        estimate: "M",
      },
      {
        title: "Datos y backtest reproducible",
        department: "quant",
        employeeId: "ledger",
        deliverable: "Diseño de backtest",
        instructions:
          "Fuente de datos, periodo, walk-forward, métricas (CAGR, Sharpe, Sortino, max DD, hit rate) y sesgos a evitar.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Gestión de riesgo y sizing",
        department: "quant",
        employeeId: "risk",
        deliverable: "Plan de riesgo",
        instructions:
          "Riesgo por operación, límite diario, correlación, drawdown máximo y cálculo de tamaño con ejemplo numérico.",
        priority: "alta",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "Ejecución y alertas",
        department: "quant",
        employeeId: "executor",
        deliverable: "Checklist de ejecución",
        instructions:
          "Tipo de orden, horarios, liquidez, slippage, alertas y plan si falla la conexión.",
        priority: "media",
        estimate: "S",
        dependsOn: [0],
      },
      {
        title: "Automatización e integración",
        department: "backend",
        employeeId: "circuit",
        deliverable: "Arquitectura del bot",
        instructions:
          "Componentes, colas, idempotencia, reconciliación de posiciones, logs y modo paper trading.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Seguridad de claves y permisos",
        department: "security",
        employeeId: "sentinel",
        deliverable: "Checklist de seguridad",
        instructions:
          "API keys con permisos mínimos, sin retiradas, rotación, cifrado, IP allowlist y kill switch.",
        priority: "alta",
        estimate: "S",
      },
      {
        title: "Operación 24/7",
        department: "devops",
        employeeId: "pipeline",
        deliverable: "Runbook de operación",
        instructions:
          "Despliegue, monitorización, alertas, reinicio seguro, límites de pérdida y post-mortem.",
        priority: "media",
        estimate: "S",
        dependsOn: [4],
      },
    ],
  },
  custom: {
    name: "Proyecto a medida",
    pitch: "Un equipo completo para llevar tu idea a una primera versión.",
    summary: "Descubrimiento, diseño, implementación, calidad y entrega.",
    stack: ["Next.js", "TypeScript", "Postgres", "Vercel"],
    seeds: [
      {
        title: "Descubrimiento y alcance",
        department: "product",
        employeeId: "atlas",
        deliverable: "PRD",
        instructions: "Problema, usuario, alcance, fuera de alcance, flujos y métricas.",
        priority: "alta",
        estimate: "S",
      },
      {
        title: "Diseño de la experiencia",
        department: "design",
        employeeId: "iris",
        deliverable: "Wireframe + UI",
        instructions: "Flujo, pantallas, copy, estados y accesibilidad.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Arquitectura técnica",
        department: "backend",
        employeeId: "forge",
        deliverable: "Diseño técnico",
        instructions: "Componentes, datos, APIs, auth, límites y decisiones.",
        priority: "alta",
        estimate: "M",
        dependsOn: [0],
      },
      {
        title: "Implementación",
        department: "frontend",
        employeeId: "lumen",
        deliverable: "Código de la primera versión",
        instructions: "Entrega archivos completos, estados y datos de ejemplo.",
        priority: "alta",
        estimate: "L",
        dependsOn: [1, 2],
      },
      {
        title: "Pruebas y entrega",
        department: "qa",
        employeeId: "probe",
        deliverable: "Plan de QA",
        instructions: "Casos, riesgos y criterio de listo.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
      {
        title: "Despliegue",
        department: "devops",
        employeeId: "pipeline",
        deliverable: "Runbook",
        instructions: "Publicación, variables, dominio, rollback y monitorización.",
        priority: "media",
        estimate: "S",
        dependsOn: [3],
      },
    ],
  },
};

function makeTasks(seeds: TaskSeed[]): SprintTask[] {
  return seeds.slice(0, 10).map((seed, index) => {
    const employee = employeeFor(seed.department, seed.employeeId);
    return {
      id: `t${index + 1}`,
      title: seed.title,
      department: seed.department,
      employeeId: employee.id,
      employeeName: employee.name,
      deliverable: seed.deliverable,
      instructions: seed.instructions,
      priority: seed.priority ?? "media",
      estimate: seed.estimate ?? "S",
      dependsOn: (seed.dependsOn ?? []).map((dep) => `t${dep + 1}`).filter((id) => id !== `t${index + 1}`),
    };
  });
}

export function buildTemplatePlan(kind: ProjectKind, brief: string): SprintPlan {
  const template = TEMPLATES[kind] ?? TEMPLATES.custom;
  const cleanBrief = brief.trim().slice(0, 1200);
  return {
    name: cleanBrief ? cleanBrief.split("\n")[0].slice(0, 70) : template.name,
    pitch: template.pitch,
    summary: cleanBrief
      ? `${template.summary}\n\nEncargo del usuario: ${cleanBrief}`
      : template.summary,
    kind,
    goals: [
      "Entregar una primera versión usable y medible",
      "Dejar documentadas las decisiones y los riesgos",
      "Terminar con un plan de pruebas y despliegue",
    ],
    stack: template.stack,
    risks: [
      "Alcance cambiante durante el sprint",
      "Dependencias externas sin SLA",
      "Datos insuficientes para validar supuestos",
    ],
    tasks: makeTasks(template.seeds),
    createdAt: Date.now(),
    source: "template",
  };
}

/**
 * Convierte la salida libre del modelo en un plan seguro: ids de empleado
 * válidos, límites de longitud y como máximo 10 tareas.
 */
export function normalizePlan(
  raw: unknown,
  kind: ProjectKind,
  brief: string,
): SprintPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const object = raw as Record<string, unknown>;
  const rawTasks = Array.isArray(object.tasks) ? object.tasks : [];
  if (rawTasks.length === 0) return null;

  const tasks: SprintTask[] = [];
  for (const item of rawTasks.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const task = item as Record<string, unknown>;
    const title = String(task.title ?? "").trim().slice(0, 120);
    const deliverable = String(task.deliverable ?? "").trim().slice(0, 160);
    if (!title || !deliverable) continue;

    const departmentRaw = String(task.department ?? "").trim();
    const employeeRaw = String(task.employeeId ?? "").trim();
    const employee =
      getEmployee(employeeRaw) ??
      EMPLOYEES.find((candidate) => candidate.department === departmentRaw) ??
      EMPLOYEES.find((candidate) => candidate.seniority === "lead") ??
      EMPLOYEES[0];

    const priorityRaw = String(task.priority ?? "media").toLowerCase();
    const priority: SprintTask["priority"] =
      priorityRaw === "alta" || priorityRaw === "baja" ? priorityRaw : "media";

    const dependsOn = Array.isArray(task.dependsOn)
      ? task.dependsOn
          .map((dep) => String(dep))
          .filter((dep) => /^t\d{1,2}$/.test(dep) && dep !== `t${tasks.length + 1}`)
          .slice(0, 4)
      : [];

    tasks.push({
      id: `t${tasks.length + 1}`,
      title,
      department: employee.department,
      employeeId: employee.id,
      employeeName: employee.name,
      deliverable,
      instructions: String(task.instructions ?? deliverable).trim().slice(0, 800),
      priority,
      estimate: String(task.estimate ?? "S").trim().slice(0, 8),
      dependsOn,
    });
  }

  if (tasks.length === 0) return null;

  const asStringArray = (value: unknown, limit: number): string[] =>
    Array.isArray(value)
      ? value
          .map((entry) => String(entry).trim())
          .filter(Boolean)
          .slice(0, limit)
      : [];

  return {
    name: String(object.name ?? "").trim().slice(0, 80) || buildTemplatePlan(kind, brief).name,
    pitch: String(object.pitch ?? "").trim().slice(0, 300) || "Plan generado por la empresa.",
    summary: String(object.summary ?? "").trim().slice(0, 1200) || brief.slice(0, 600),
    kind,
    goals: asStringArray(object.goals, 6),
    stack: asStringArray(object.stack, 12),
    risks: asStringArray(object.risks, 6),
    tasks,
    createdAt: Date.now(),
    source: "ai",
  };
}

export function planToMarkdown(plan: SprintPlan, artifacts: Record<string, string> = {}): string {
  const lines: string[] = [
    `# ${plan.name}`,
    "",
    `> ${plan.pitch}`,
    "",
    plan.summary,
    "",
    `**Tipo:** ${plan.kind} · **Tareas:** ${plan.tasks.length} · **Origen:** ${plan.source}`,
    "",
    "## Objetivos",
    ...(plan.goals.length ? plan.goals.map((goal) => `- ${goal}`) : ["- (sin objetivos)"]),
    "",
    "## Stack",
    ...(plan.stack.length ? plan.stack.map((item) => `- ${item}`) : ["- (sin stack)"]),
    "",
    "## Riesgos",
    ...(plan.risks.length ? plan.risks.map((risk) => `- ${risk}`) : ["- (sin riesgos)"]),
    "",
    "## Tareas",
  ];

  plan.tasks.forEach((task) => {
    lines.push(
      "",
      `### ${task.id.toUpperCase()} · ${task.title}`,
      `- **Responsable:** ${task.employeeName} (\`${task.employeeId}\`) · ${task.department}`,
      `- **Entregable:** ${task.deliverable}`,
      `- **Prioridad:** ${task.priority} · **Estimación:** ${task.estimate}`,
      `- **Depende de:** ${task.dependsOn.length ? task.dependsOn.join(", ") : "nada"}`,
      "",
      task.instructions,
    );
    const artifact = artifacts[task.id];
    if (artifact) {
      lines.push("", "#### Entregable generado", "", artifact);
    }
  });

  return lines.join("\n");
}
