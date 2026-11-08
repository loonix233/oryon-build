import { z } from "zod";
import { authorizeOffice } from "@/lib/office/access";
import { limitIpAction } from "@/lib/rate-limit";
import {
  buildSystemPrompt,
  defaultModelFor,
  getDepartment,
  getEmployee,
  offlineReply,
  resolveModel,
} from "@/lib/office/company";
import { chatCompletion, isLlmConfigured } from "@/lib/office/llm";
import { offlineDeliverable } from "@/lib/office/offline";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

const taskSchema = z
  .object({
    title: z.string().max(160),
    deliverable: z.string().max(200),
    instructions: z.string().max(1200),
    plan: z.string().max(2400),
  })
  .partial();

const bodySchema = z.object({
  employeeId: z.string().min(1).max(40),
  messages: z.array(messageSchema).min(1).max(24),
  model: z.string().max(80).optional(),
  deliverable: z.boolean().optional(),
  task: taskSchema.optional(),
});

function taskContext(
  task: z.infer<typeof taskSchema> | undefined,
  deliverable: boolean | undefined,
): string | undefined {
  if (!task && !deliverable) return undefined;
  const parts: string[] = [];
  if (task) {
    parts.push(
      "Estás ejecutando una tarea concreta de un sprint de la empresa.",
      task.plan ? `Proyecto y plan:\n${task.plan}` : "",
      `Tarea: ${task.title ?? "(sin título)"}`,
      `Entregable esperado: ${task.deliverable ?? "(sin especificar)"}`,
      `Instrucciones: ${task.instructions ?? "(sin instrucciones extra)"}`,
    );
  }
  parts.push(
    "Entrega el ARTEFACTO FINAL, no un plan genérico ni una explicación de lo que harías.",
    "Estructura la respuesta en Markdown: decisión/resumen, artefacto completo, supuestos, riesgos y siguiente paso.",
    "Si es código, incluye archivos completos y ejecutables en bloques con el nombre del archivo. Sin TODOs.",
    "Si falta información, elige un supuesto razonable y decláralo.",
  );
  return parts.filter(Boolean).join("\n");
}

export async function POST(request: Request) {
  const unauthorized = await authorizeOffice(request);
  if (unauthorized) return unauthorized;

  const limited = await limitIpAction(
    request,
    "office-chat",
    60,
    10 * 60_000,
    "Has hecho demasiadas peticiones a la oficina. Espera unos minutos.",
  );
  if (limited) return limited;

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return Response.json(
      { ok: false, error: "Petición inválida: revisa employeeId y messages.", code: "bad_request" },
      { status: 400 },
    );
  }

  const employee = getEmployee(parsed.employeeId);
  if (!employee) {
    return Response.json(
      { ok: false, error: "Ese empleado no existe en el organigrama.", code: "unknown_employee" },
      { status: 404 },
    );
  }

  const department = getDepartment(employee.department);
  const model = resolveModel(employee.id, parsed.model);
  const lastUser = [...parsed.messages].reverse().find((message) => message.role === "user");
  const extra = taskContext(parsed.task, parsed.deliverable);

  const publicEmployee = {
    id: employee.id,
    name: employee.name,
    role: employee.role,
    department: employee.department,
    departmentName: department?.name ?? employee.department,
    defaultModel: defaultModelFor(employee),
    model,
  };

  if (!isLlmConfigured()) {
    return Response.json({
      ok: true,
      mode: "offline",
      model,
      employee: publicEmployee,
      text: extra
        ? offlineDeliverable(employee, parsed.task, lastUser?.content ?? "")
        : offlineReply(
            {
              id: employee.id,
              name: employee.name,
              role: employee.role,
              department: employee.department,
              defaultModel: defaultModelFor(employee),
              deliverables: employee.deliverables,
              skills: employee.skills,
            },
            lastUser?.content ?? "",
            extra,
          ),
      notice:
        "No hay proveedor de IA configurado. Define ORYON_AI_API_KEY y ORYON_AI_BASE_URL en el servidor para respuestas reales.",
    });
  }

  const history = parsed.messages.slice(-12).map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const result = await chatCompletion({
    model,
    messages: [{ role: "system", content: buildSystemPrompt(employee, extra) }, ...history],
    temperature: extra ? 0.45 : 0.6,
    maxTokens: extra ? 4200 : 2200,
    timeoutMs: extra ? 110_000 : 70_000,
  });

  if (!result.ok) {
    return Response.json(
      {
        ok: false,
        mode: "error",
        model,
        employee: publicEmployee,
        error: result.error,
        code: result.code ?? "provider_error",
      },
      { status: result.status },
    );
  }

  return Response.json({
    ok: true,
    mode: "ai",
    model: result.model,
    employee: publicEmployee,
    text: result.text,
    usage: result.usage,
  });
}
