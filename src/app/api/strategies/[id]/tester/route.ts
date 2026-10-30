import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { validateStrategy } from "@/lib/strategy/schema";
import { enqueueTesterJob } from "@/lib/tester/store";

/**
 * Vuelve a encolar una versión en el Strategy Tester.
 *
 * El navegador puede elegir símbolo y fechas: así una estrategia de cripto
 * guardada con un símbolo que el bróker no ofrece se puede probar contra un
 * mercado equivalente sin tener que duplicar la estrategia.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const versionId =
    typeof payload.versionId === "string" ? payload.versionId : "";
  if (!versionId) {
    return Response.json(
      { ok: false, error: "Falta la versión que se quiere probar." },
      { status: 400 },
    );
  }

  const version = await prisma.strategyVersion.findFirst({
    where: {
      id: versionId,
      strategyId: id,
      strategy: { userId: user.id },
    },
    select: { id: true, definition: true },
  });

  if (!version) {
    return Response.json(
      { ok: false, error: "La versión ya no existe." },
      { status: 404 },
    );
  }

  const validation = validateStrategy(version.definition);
  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        error: `La estrategia guardada no es válida: ${validation.errors.join(" · ")}`,
      },
      { status: 422 },
    );
  }

  const result = await enqueueTesterJob({
    userId: user.id,
    versionId: version.id,
    definition: validation.strategy,
    params: payload.params ?? payload,
    force: true,
  });

  return Response.json(result, { status: result.ok ? 200 : 500 });
}
