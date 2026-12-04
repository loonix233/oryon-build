import { prisma } from "@/lib/db";
import { bridgeHealth, bridgeSymbol } from "@/lib/live/bridge";
import { ensureRuntime, startDeployment, stopDeployment } from "@/lib/live/runtime";
import { marketClosedNow } from "@/lib/live/session";
import { marketForBrokerSymbol } from "@/lib/live/symbols";
import {
  createLiveDeployment,
  ensureLiveSchema,
} from "@/lib/persistence/live";

export interface BotInvalidMarket {
  symbol: string;
  reason: string;
}

export interface StartBotInput {
  userId: string;
  versionId: string;
  symbols: string[];
  riskPct: number;
  maxDailyLossPct: number;
  /** Nombre del grupo. Si falta, se deriva de la estrategia. */
  botName?: string;
}

export type StartBotResult =
  | {
      ok: false;
      status: number;
      error: string;
      invalid?: BotInvalidMarket[];
    }
  | {
      ok: true;
      status: number;
      botName: string;
      started: string[];
      reused: string[];
      invalid: BotInvalidMarket[];
      errors: BotInvalidMarket[];
      riskPerSymbol: number;
      totalRisk: number;
    };

/**
 * Crea (o reanuda) un piloto multi-mercado: un despliegue por símbolo, todos
 * con la misma versión de estrategia y el mismo freno de pérdida diaria.
 *
 * Solo se permite en cuentas demo. El piloto distribuye el riesgo total entre
 * los mercados elegidos para que diez posiciones no sumen diez veces el riesgo.
 *
 * Vive aquí y no en la ruta para que lo usen tanto la web de escritorio como
 * las órdenes que llegan desde el navegador.
 */
export async function startBot(input: StartBotInput): Promise<StartBotResult> {
  const symbols = [...new Set(
    input.symbols
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean),
  )].slice(0, 24);

  if (symbols.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Selecciona al menos un mercado.",
    };
  }

  const totalRisk = Math.min(20, Math.max(0.1, input.riskPct));
  const maxDailyLossPct = Math.min(20, Math.max(0.1, input.maxDailyLossPct));

  const version = await prisma.strategyVersion.findFirst({
    where: { id: input.versionId, strategy: { userId: input.userId } },
    select: {
      id: true,
      strategy: { select: { name: true } },
    },
  });
  if (!version) {
    return {
      ok: false,
      status: 404,
      error: "La versión ya no existe.",
    };
  }

  await ensureRuntime();
  await ensureLiveSchema();

  let health;
  try {
    health = await bridgeHealth();
  } catch {
    return {
      ok: false,
      status: 503,
      error:
        "No se puede contactar con MetaTrader 5. Abre el terminal y comprueba que el puente está en marcha.",
    };
  }

  if (!health.terminal.connected) {
    return {
      ok: false,
      status: 503,
      error: "MetaTrader 5 no está conectado.",
    };
  }
  if (health.account.trade_mode !== 0) {
    return {
      ok: false,
      status: 403,
      error:
        "El piloto automático solo opera en cuentas demo. Cambia a una cuenta demo en MetaTrader 5.",
    };
  }
  if (!health.terminal.trade_allowed) {
    return {
      ok: false,
      status: 400,
      error:
        "El trading algorítmico está apagado en MetaTrader 5. Pulsa el botón «Trading algorítmico» de la barra de herramientas y comprueba que Herramientas > Opciones > Asesores expertos lo permite.",
    };
  }

  const botName =
    input.botName?.trim().slice(0, 80) ||
    botNameFor(version.strategy.name);

  const alreadyRunning = await prisma.deployment.findFirst({
    where: { userId: input.userId, botName, status: "running" },
    select: { id: true },
  });
  if (alreadyRunning) {
    return {
      ok: false,
      status: 409,
      error:
        "Ya hay un piloto en marcha con esta estrategia. Deténlo antes de crear otro.",
    };
  }

  const valid: string[] = [];
  const invalid: BotInvalidMarket[] = [];

  for (const symbol of symbols) {
    try {
      const info = await bridgeSymbol(symbol);
      if (info.symbol.trade_mode === 0) {
        invalid.push({
          symbol,
          reason: "el bróker no permite operar con este símbolo",
        });
      } else if (!info.tick || info.tick.bid <= 0 || info.tick.ask <= 0) {
        // Sin precios puede ser fin de semana. El bróker sí permite operar el
        // símbolo, así que el piloto se configura igual y el runtime esperará
        // a la apertura en vez de obligar a hacerlo un lunes por la mañana.
        if (marketClosedNow(marketForBrokerSymbol(symbol))) {
          valid.push(symbol);
        } else {
          invalid.push({
            symbol,
            reason: "el mercado está cerrado o no hay precios",
          });
        }
      } else {
        valid.push(symbol);
      }
    } catch {
      invalid.push({ symbol, reason: "el bróker no tiene este símbolo" });
    }
  }

  if (valid.length === 0) {
    return {
      ok: false,
      status: 422,
      error: "Ninguno de los mercados elegidos se puede operar ahora mismo.",
      invalid,
    };
  }

  const perSymbolRisk = Math.max(0.01, totalRisk / valid.length);
  const existing = await prisma.deployment.findMany({
    where: {
      userId: input.userId,
      versionId: version.id,
      symbol: { in: valid },
    },
    select: {
      id: true,
      symbol: true,
      versionId: true,
      status: true,
      botName: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const started: string[] = [];
  const reused: string[] = [];
  const errors: BotInvalidMarket[] = [];

  // Un piloto nunca adopta un despliegue suelto: al borrar el piloto se
  // llevaría por delante un bot que el usuario creó aparte. Si ese despliegue
  // suelto está en marcha, se pide detenerlo para no operar dos veces.
  const standaloneRunning = existing.filter(
    (row) => row.botName === "" && row.status === "running",
  );
  if (standaloneRunning.length > 0) {
    return {
      ok: false,
      status: 409,
      error:
        "Hay un despliegue suelto en marcha con esta estrategia y mercado. Deténlo antes de crear el piloto para no duplicar órdenes.",
      invalid: standaloneRunning.map((row) => ({
        symbol: row.symbol,
        reason: "despliegue suelto en marcha",
      })),
    };
  }

  for (const symbol of valid) {
    /**
     * Reutiliza solo los despliegues que ya pertenecen a este piloto. Los
     * despliegues sueltos se dejan intactos y el piloto crea los suyos.
     */
    const previous = pickPilotDeployment(existing, symbol, botName);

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
      const created = await createLiveDeployment(input.userId, {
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
          error instanceof Error
            ? error.message
            : "no se pudo iniciar el despliegue",
      });
    }
  }

  return {
    ok: true,
    status: 201,
    botName,
    started,
    reused,
    invalid,
    errors,
    riskPerSymbol: perSymbolRisk,
    totalRisk,
  };
}

/** Nombre estable del piloto para una estrategia. */
export function botNameFor(strategyName: string): string {
  return `Piloto · ${strategyName}`.slice(0, 80);
}

/**
 * Elige el despliegue que puede reutilizar un piloto.
 *
 * Solo valen los que ya pertenecen al mismo piloto (`botName`). Nunca se
 * adopta un despliegue suelto (`botName === ""`): al borrar el piloto se
 * llevaría por delante un bot creado aparte por el usuario.
 */
export function pickPilotDeployment<
  T extends { symbol: string; botName: string },
>(rows: readonly T[], symbol: string, botName: string): T | undefined {
  return rows.find((row) => row.symbol === symbol && row.botName === botName);
}

/**
 * Detiene todos los despliegues de un piloto y cierra sus posiciones.
 * Se usa al apagar el bot desde el navegador.
 */
export async function stopBot(
  userId: string,
  botName: string,
): Promise<{ stopped: number }> {
  const deployments = await prisma.deployment.findMany({
    where: { userId, botName, status: { in: ["running", "paused"] } },
    select: { id: true },
  });

  for (const deployment of deployments) {
    try {
      await stopDeployment(deployment.id, {
        closePosition: true,
        reason: "bot detenido desde la web",
      });
    } catch {
      // Si uno falla, seguimos con el resto.
    }
  }

  return { stopped: deployments.length };
}

/** Prefijo con el que se marcan los pilotos que manda el navegador. */
export const REMOTE_BOT_PREFIX = "Piloto remoto · ";

/** Detiene todos los pilotos administrados desde el navegador. */
export async function stopRemoteBots(userId: string): Promise<number> {
  const rows = await prisma.deployment.findMany({
    where: {
      userId,
      status: { in: ["running", "paused"] },
      botName: { startsWith: REMOTE_BOT_PREFIX },
    },
    select: { id: true },
  });
  let stopped = 0;
  for (const row of rows) {
    try {
      await stopDeployment(row.id, {
        closePosition: true,
        reason: "bot detenido desde la web",
      });
      stopped += 1;
    } catch {
      // seguimos
    }
  }
  return stopped;
}
