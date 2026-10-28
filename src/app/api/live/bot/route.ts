import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { bridgeHealth, bridgeSymbol } from "@/lib/live/bridge";
import {
  ensureRuntime,
  startDeployment,
} from "@/lib/live/runtime";
import {
  createLiveDeployment,
  ensureLiveSchema,
} from "@/lib/persistence/live";

/**
 * Crea (o reanuda) un piloto multi-mercado: un despliegue por símbolo, todos
 * con la misma versión de estrategia y el mismo freno de pérdida diaria.
 *
 * Solo se permite en cuentas demo. El piloto distribuye el riesgo total entre
 * los mercados elegidos para que diez posiciones no sumen diez veces el riesgo.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as {
    versionId?: unknown;
    symbols?: unknown;
    riskPct?: unknown;
    maxDailyLossPct?: unknown;
  };

  if (typeof payload.versionId !== "string" || !payload.versionId) {
    return Response.json(
      { ok: false, error: "Elige una estrategia guardada." },
      { status: 400 },
    );
  }

  const symbols = Array.isArray(payload.symbols)
    ? [...new Set(
        payload.symbols
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean),
      )].slice(0, 24)
    : [];

  if (symbols.length === 0) {
    return Response.json(
      { ok: false, error: "Selecciona al menos un mercado." },
      { status: 400 },
    );
  }

  const totalRisk =
    typeof payload.riskPct === "number" && Number.isFinite(payload.riskPct)
      ? Math.min(20, Math.max(0.1, payload.riskPct))
      : 3;
  const maxDailyLossPct =
    typeof payload.maxDailyLossPct === "number" &&
    Number.isFinite(payload.maxDailyLossPct)
      ? Math.min(20, Math.max(0.1, payload.maxDailyLossPct))
      : 3;

  const version = await prisma.strategyVersion.findFirst({
    where: { id: payload.versionId, strategy: { userId: user.id } },
    select: {
      id: true,
      strategy: { select: { name: true } },
    },
  });
  if (!version) {
    return Response.json(
      { ok: false, error: "La versión ya no existe." },
      { status: 404 },
    );
  }

  await ensureRuntime();
  await ensureLiveSchema();

  let health;
  try {
    health = await bridgeHealth();
  } catch {
    return Response.json(
      {
        ok: false,
        error:
          "No se puede contactar con MetaTrader 5. Abre el terminal y comprueba que el puente está en marcha.",
      },
      { status: 503 },
    );
  }

  if (!health.terminal.connected) {
    return Response.json(
      { ok: false, error: "MetaTrader 5 no está conectado." },
      { status: 503 },
    );
  }
  if (health.account.trade_mode !== 0) {
    return Response.json(
      {
        ok: false,
        error:
          "El piloto automático solo opera en cuentas demo. Cambia a una cuenta demo en MetaTrader 5.",
      },
      { status: 403 },
    );
  }
  if (!health.terminal.trade_allowed) {
    return Response.json(
      {
        ok: false,
        error:
          "El trading algorítmico está apagado en MetaTrader 5. Pulsa el botón «Trading algorítmico» de la barra de herramientas y comprueba que Herramientas > Opciones > Asesores expertos lo permite.",
      },
      { status: 400 },
    );
  }

  const botName = `Piloto · ${version.strategy.name}`.slice(0, 80);

  const alreadyRunning = await prisma.deployment.findFirst({
    where: { userId: user.id, botName, status: "running" },
    select: { id: true },
  });
  if (alreadyRunning) {
    return Response.json(
      {
        ok: false,
        error:
          "Ya hay un piloto en marcha con esta estrategia. Deténlo antes de crear otro.",
      },
      { status: 409 },
    );
  }

  const valid: string[] = [];
  const invalid: Array<{ symbol: string; reason: string }> = [];

  for (const symbol of symbols) {
    try {
      const info = await bridgeSymbol(symbol);
      if (info.symbol.trade_mode === 0) {
        invalid.push({
          symbol,
          reason: "el bróker no permite operar con este símbolo",
        });
      } else if (!info.tick || info.tick.bid <= 0 || info.tick.ask <= 0) {
        invalid.push({
          symbol,
          reason: "el mercado está cerrado o no hay precios",
        });
      } else {
        valid.push(symbol);
      }
    } catch {
      invalid.push({ symbol, reason: "el bróker no tiene este símbolo" });
    }
  }

  if (valid.length === 0) {
    return Response.json(
      {
        ok: false,
        error: "Ninguno de los mercados elegidos se puede operar ahora mismo.",
        invalid,
      },
      { status: 422 },
    );
  }

  const perSymbolRisk = Math.max(0.01, totalRisk / valid.length);
  const existing = await prisma.deployment.findMany({
    where: { userId: user.id, versionId: version.id, symbol: { in: valid } },
    select: { id: true, symbol: true, versionId: true, status: true, botName: true },
    orderBy: { createdAt: "asc" },
  });

  const started: string[] = [];
  const reused: string[] = [];
  const errors: Array<{ symbol: string; reason: string }> = [];

  for (const symbol of valid) {
    /**
     * Reutiliza el despliegue de este piloto si ya existe y, si no, adopta el
     * despliegue suelto de la misma estrategia y mercado. Así activar el
     * piloto no abre una segunda posición en el mismo mercado.
     */
    const previous =
      existing.find(
        (row) => row.symbol === symbol && row.botName === botName,
      ) ??
      existing.find((row) => row.symbol === symbol && row.botName === "");

    let deploymentId = previous?.id;

    if (deploymentId) {
      await prisma.deployment.update({
        where: { id: deploymentId },
        data: {
          mode: "live",
          riskPct: perSymbolRisk,
          maxDailyLossPct,
          allowReal: false,
          lastError: "",
          botName,
        },
      });
      reused.push(symbol);
    } else {
      const created = await createLiveDeployment(user.id, {
        versionId: version.id,
        mode: "live",
        symbol,
        riskPct: perSymbolRisk,
        maxDailyLossPct,
        allowReal: false,
        botName,
      });
      if (!created.ok) {
        errors.push({ symbol, reason: created.error });
        continue;
      }
      deploymentId = created.id;
    }

    try {
      await startDeployment(deploymentId);
      started.push(symbol);
    } catch (error) {
      errors.push({
        symbol,
        reason:
          error instanceof Error ? error.message : "no se pudo iniciar el despliegue",
      });
    }
  }

  return Response.json(
    {
      ok: started.length > 0,
      botName,
      started,
      reused,
      invalid,
      errors,
      riskPerSymbol: perSymbolRisk,
      totalRisk,
    },
    { status: started.length > 0 ? 201 : 422 },
  );
}
