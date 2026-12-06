import { Prisma } from "@prisma/client";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  deleteLiveDeployment,
  getLiveDeployment,
} from "@/lib/persistence/live";
import {
  ensureRuntime,
  startDeployment,
  stopDeployment,
  syncOpenTargets,
} from "@/lib/live/runtime";
import { prisma } from "@/lib/db";
import { showMt5TradeMonitor } from "@/lib/desktop/mt5-monitor";
import { timeFilterSchema, timeframeSchema } from "@/lib/strategy/schema";
import {
  clampCloseAtR,
  clampMaxOpenPositions,
  clampSizingValue,
  clampStopLossX,
  normalizeSizingMode,
} from "@/lib/live/sizing";
import { clampDailyLossPct, clampRiskPct } from "@/lib/risk/limits";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureRuntime();
  const { id } = await params;
  const deployment = await getLiveDeployment(user.id, id);
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true, deployment });
}

export async function PATCH(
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

  const payload = body as {
    action?: unknown;
    closePosition?: unknown;
    botName?: unknown;
    description?: unknown;
    symbol?: unknown;
    timeframe?: unknown;
    direction?: unknown;
    entryMode?: unknown;
    lossTimeStopBars?: unknown;
    timeFilter?: unknown;
    maxOpenPositions?: unknown;
    closeAtR?: unknown;
    stopLossX?: unknown;
    riskPct?: unknown;
    sizingMode?: unknown;
    fixedAmount?: unknown;
    fixedLots?: unknown;
    maxDailyLossPct?: unknown;
  };

  const owned = await getLiveDeployment(user.id, id);
  if (!owned) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  try {
    if (payload.action === "rename") {
      const botName =
        typeof payload.botName === "string"
          ? payload.botName.trim().replace(/\s+/g, " ").slice(0, 80)
          : "";
      if (!botName) {
        return Response.json(
          { ok: false, error: "El nombre no puede estar vacío." },
          { status: 422 },
        );
      }
      // Solo cambia la etiqueta del bot: no reinicia la evaluación ni toca la
      // temporalidad.
      await prisma.deployment.updateMany({
        where: { id, userId: user.id },
        data: { botName },
      });
    } else if (payload.action === "update") {
      const symbol =
        typeof payload.symbol === "string"
          ? payload.symbol.trim().toUpperCase()
          : owned.symbol;
      if (!symbol) {
        return Response.json(
          { ok: false, error: "Elige un símbolo del bróker." },
          { status: 422 },
        );
      }

      const timeframe =
        typeof payload.timeframe === "string"
          ? payload.timeframe
          : owned.timeframe;
      const parsedTimeframe = timeframeSchema.safeParse(timeframe);
      if (!parsedTimeframe.success) {
        return Response.json(
          { ok: false, error: "La temporalidad no es válida." },
          { status: 422 },
        );
      }

      const symbolChanged = symbol !== owned.symbol;
      if (owned.status === "running" && symbolChanged) {
        return Response.json(
          {
            ok: false,
            error:
              "Detén el despliegue antes de cambiar el activo. La temporalidad y el resto de ajustes se aplican en caliente.",
          },
          { status: 409 },
        );
      }

      const data: Prisma.DeploymentUpdateInput = {
        symbol,
        timeframe: parsedTimeframe.data,
        lastError: "",
        lastDecision: "Configuración actualizada; esperando vela",
        // Cualquier cambio reinicia la evaluación desde la vela actual.
        lastBarTime: null,
      };

      if (payload.maxOpenPositions !== undefined) {
        data.maxOpenPositions = clampMaxOpenPositions(
          Number(payload.maxOpenPositions),
        );
      }
      if (payload.direction !== undefined) {
        if (
          payload.direction !== "auto" &&
          payload.direction !== "long" &&
          payload.direction !== "short"
        ) {
          return Response.json(
            { ok: false, error: "La dirección no es válida." },
            { status: 422 },
          );
        }
        data.direction = payload.direction;
      }
      if (payload.entryMode !== undefined) {
        if (
          payload.entryMode !== "signal" &&
          payload.entryMode !== "everyCandle"
        ) {
          return Response.json(
            { ok: false, error: "El modo de entrada no es válido." },
            { status: 422 },
          );
        }
        data.entryMode = payload.entryMode;
      }
      if (payload.lossTimeStopBars !== undefined) {
        const bars = Number(payload.lossTimeStopBars);
        if (!Number.isFinite(bars) || bars < 0 || bars > 50) {
          return Response.json(
            { ok: false, error: "Las velas de cierre en pérdida no son válidas." },
            { status: 422 },
          );
        }
        data.lossTimeStopBars = Math.trunc(bars);
      }
      if (payload.closeAtR !== undefined) {
        data.closeAtR = clampCloseAtR(Number(payload.closeAtR));
      }
      if (payload.stopLossX !== undefined) {
        data.stopLossX = clampStopLossX(Number(payload.stopLossX));
      }
      if (payload.sizingMode !== undefined) {
        data.sizingMode = normalizeSizingMode(payload.sizingMode);
      }
      if (payload.riskPct !== undefined) {
        data.riskPct = clampRiskPct(Number(payload.riskPct));
      }
      if (payload.fixedAmount !== undefined) {
        data.fixedAmount = clampSizingValue(
          "fixedAmount",
          Number(payload.fixedAmount),
        );
      }
      if (payload.fixedLots !== undefined) {
        data.fixedLots = clampSizingValue(
          "fixedLots",
          Number(payload.fixedLots),
        );
      }
      if (payload.maxDailyLossPct !== undefined) {
        data.maxDailyLossPct = clampDailyLossPct(
          Number(payload.maxDailyLossPct),
        );
      }
      if (payload.description !== undefined) {
        data.description =
          typeof payload.description === "string"
            ? payload.description.trim().slice(0, 500)
            : "";
      }

      if (payload.timeFilter !== undefined) {
        if (payload.timeFilter === null) {
          data.timeFilter = Prisma.DbNull;
        } else {
          const parsedFilter = timeFilterSchema.safeParse(payload.timeFilter);
          if (!parsedFilter.success) {
            return Response.json(
              { ok: false, error: "El filtro horario no es válido." },
              { status: 422 },
            );
          }
          data.timeFilter = parsedFilter.data;
        }
      }

      await prisma.deployment.updateMany({
        where: { id, userId: user.id },
        data,
      });
      if (payload.closeAtR !== undefined || payload.stopLossX !== undefined) {
        void syncOpenTargets(id);
      }
    } else if (payload.action === "reset-stats") {
      await prisma.$transaction([
        prisma.liveOrder.deleteMany({
          where: { deploymentId: id, status: { not: "open" } },
        }),
        prisma.liveSnapshot.deleteMany({ where: { deploymentId: id } }),
        prisma.deploymentEvent.deleteMany({ where: { deploymentId: id } }),
        prisma.deployment.updateMany({
          where: { id, userId: user.id },
          data: {
            lastDecision: "Estadísticas reiniciadas; esperando vela",
            lastError: "",
          },
        }),
      ]);
    } else if (payload.action === "start") {
      await startDeployment(id);
      // Al arrancar un bot real o demo, deja MT5 delante para ver las
      // posiciones en la Caja de herramientas. En simulación no hay órdenes.
      if (owned.mode === "live") showMt5TradeMonitor();
    } else if (payload.action === "stop") {
      await stopDeployment(id, {
        closePosition: payload.closePosition === true,
      });
    } else {
      return Response.json(
        { ok: false, error: "Acción no reconocida." },
        { status: 400 },
      );
    }
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo cambiar el estado.",
      },
      { status: 400 },
    );
  }

  const deployment = await getLiveDeployment(user.id, id);
  return Response.json({ ok: true, deployment });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const result = await deleteLiveDeployment(user.id, id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
