import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { limitUserAction } from "@/lib/rate-limit";
import { exportToMql5 } from "@/lib/strategy/mql5";
import { validateStrategy } from "@/lib/strategy/schema";
import { createStrategyExport } from "@/lib/strategy/transfer";

/** Exporta una versión concreta como archivo JSON descargable. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "strategy-export",
    60,
    60 * 60_000,
    "Has exportado demasiadas estrategias seguidas. Espera un rato.",
  );
  if (limited) return limited;

  const { id } = await params;
  const url = new URL(request.url);
  const versionId = url.searchParams.get("version") ?? "";

  const version = await prisma.strategyVersion.findFirst({
    where: {
      strategyId: id,
      strategy: { userId: user.id },
      ...(versionId ? { id: versionId } : {}),
    },
    orderBy: { version: "desc" },
    select: { definition: true, version: true, strategy: { select: { name: true } } },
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
      { ok: false, error: "La definición guardada no es válida.", issues: validation.errors },
      { status: 422 },
    );
  }

  const payload = createStrategyExport(validation.strategy);
  const baseName =
    version.strategy.name
      .replace(/[^\w.-]+/g, "-")
      .toLowerCase()
      .slice(0, 60) || "estrategia";

  // El EA listo para MetaTrader 5: se copia en MQL5/Experts y se compila allí.
  if (url.searchParams.get("format") === "mq5") {
    const exported = exportToMql5(validation.strategy);
    return new Response(exported.code, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}-v${version.version}.mq5"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const filename = `${baseName}-v${version.version}.json`;

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
