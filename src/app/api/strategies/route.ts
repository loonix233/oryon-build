import { saveStrategy } from "@/lib/persistence/mutations";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as {
    strategyId?: unknown;
    definition?: unknown;
    name?: unknown;
    message?: unknown;
  };

  const result = await saveStrategy({
    strategyId:
      typeof payload.strategyId === "string" ? payload.strategyId : null,
    definition: payload.definition,
    name: typeof payload.name === "string" ? payload.name : undefined,
    message: typeof payload.message === "string" ? payload.message : undefined,
  });

  return Response.json(result, { status: result.ok ? 200 : 422 });
}
