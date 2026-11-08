import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { limitUserAction } from "@/lib/rate-limit";
import { saveStrategy } from "@/lib/persistence/mutations";
import { parseStrategyImport } from "@/lib/strategy/transfer";

/** Importa un JSON exportado por Oryon (o una estrategia suelta válida). */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "strategy-import",
    20,
    60 * 60_000,
    "Has importado demasiadas estrategias seguidas. Espera un rato.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "El archivo no es JSON válido." },
      { status: 400 },
    );
  }

  const parsed = parseStrategyImport(body);
  if (!parsed.ok) {
    return Response.json(
      {
        ok: false,
        error: "La estrategia del archivo no es válida.",
        issues: parsed.errors,
      },
      { status: 422 },
    );
  }

  const result = await saveStrategy(user.id, {
    definition: parsed.strategy,
    name: parsed.strategy.name,
    message: "Importada desde JSON",
  });

  return Response.json(result, { status: result.ok ? 201 : 422 });
}
