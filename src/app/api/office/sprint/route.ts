import { z } from "zod";
import { authorizeOffice } from "@/lib/office/access";
import { limitIpAction } from "@/lib/rate-limit";
import {
  EMPLOYEES,
  buildSystemPrompt,
  defaultModelFor,
  getEmployee,
  resolveModel,
} from "@/lib/office/company";
import { chatCompletion, extractJson, isLlmConfigured } from "@/lib/office/llm";
import {
  buildTemplatePlan,
  normalizePlan,
  type ProjectKind,
  type SprintPlan,
} from "@/lib/office/plan";

const bodySchema = z.object({
  brief: z.string().min(3).max(4000),
  kind: z.enum(["web", "app", "saas", "api", "bot", "custom"]).default("custom"),
  model: z.string().max(80).optional(),
});

const SYSTEM = `Eres el Product Manager que planifica un sprint para Oryon Software Company.
Convierte el encargo del usuario en un plan ejecutable por empleados-IA reales.
Devuelve SOLO un objeto JSON válido, sin texto antes ni después, sin fences.

Formato exacto:
{
  "name": "nombre corto del proyecto",
  "pitch": "una frase de valor",
  "summary": "2-4 frases con alcance y enfoque",
  "goals": ["3-5 objetivos medibles"],
  "stack": ["tecnologías concretas"],
  "risks": ["3-6 riesgos reales"],
  "tasks": [
    {
      "title": "título accionable",
      "department": "id de departamento",
      "employeeId": "id de empleado de la lista",
      "deliverable": "artefacto concreto",
      "instructions": "qué debe producir exactamente, con formato y criterios",
      "priority": "alta|media|baja",
      "estimate": "S|M|L",
      "dependsOn": ["t1"]
    }
  ]
}

Reglas:
- Entre 6 y 9 tareas, ordenadas por dependencia.
- Usa solo empleados de la lista facilitada y su departamento.
- No asignes más de 2 tareas al mismo empleado.
- La primera tarea es descubrimiento/alcance; las últimas incluyen calidad y entrega.
- Cada tarea debe ser un artefacto verificable, no una reunión.
- Español de España. Sin promesas de rentabilidad ni asesoramiento fiscal.`;

function employeeCatalog(): string {
  return EMPLOYEES.map(
    (employee) => `- ${employee.id} · ${employee.role} · ${employee.department}`,
  ).join("\n");
}

export async function POST(request: Request) {
  const unauthorized = await authorizeOffice(request);
  if (unauthorized) return unauthorized;

  const limited = await limitIpAction(
    request,
    "office-sprint",
    20,
    10 * 60_000,
    "Has planificado demasiados sprints seguidos. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json(
      { ok: false, error: "Petición inválida: brief y kind son obligatorios.", code: "bad_request" },
      { status: 400 },
    );
  }

  const kind = body.kind as ProjectKind;
  const planner = getEmployee("atlas") ?? EMPLOYEES[0];
  const model = resolveModel(planner.id, body.model);

  if (!isLlmConfigured()) {
    return Response.json({
      ok: true,
      mode: "offline",
      model,
      plan: buildTemplatePlan(kind, body.brief),
      notice:
        "Plan de plantilla: no hay IA configurada. Define ORYON_AI_API_KEY para que el Product Manager lo adapte a tu encargo.",
    });
  }

  const system = `${buildSystemPrompt(planner)}
${SYSTEM}

Empleados disponibles (id · rol · departamento):
${employeeCatalog()}`;

  const user = `Tipo de proyecto: ${kind}
Encargo del usuario:
${body.brief}

Genera el plan JSON ahora.`;

  const result = await chatCompletion({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.3,
    maxTokens: 3200,
    timeoutMs: 100_000,
  });

  if (!result.ok) {
    return Response.json({
      ok: true,
      mode: "offline",
      model,
      plan: buildTemplatePlan(kind, body.brief),
      notice: `La IA falló (${result.error}). Se muestra el plan de plantilla; puedes ejecutarlo igualmente.`,
    });
  }

  let plan: SprintPlan | null = null;
  try {
    plan = normalizePlan(extractJson(result.text), kind, body.brief);
  } catch {
    plan = null;
  }

  if (!plan) {
    return Response.json({
      ok: true,
      mode: "offline",
      model,
      plan: buildTemplatePlan(kind, body.brief),
      notice: "La IA no devolvió un plan válido. Se usa la plantilla por tipo de proyecto.",
    });
  }

  return Response.json({
    ok: true,
    mode: "ai",
    model,
    planner: {
      id: planner.id,
      name: planner.name,
      role: planner.role,
      defaultModel: defaultModelFor(planner),
    },
    plan,
  });
}
