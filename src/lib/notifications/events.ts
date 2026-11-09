import { prisma } from "@/lib/db";
import { fireNotification } from "@/lib/notifications";
import type { NotificationEventType } from "@/lib/notifications/types";

type DeploymentNotificationType = Extract<
  NotificationEventType,
  "bot_stopped" | "bot_failed" | "daily_loss" | "order_rejected"
>;

const TITLES: Record<DeploymentNotificationType, string> = {
  bot_stopped: "Bot detenido",
  bot_failed: "Bot detenido por error",
  daily_loss: "Límite diario alcanzado",
  order_rejected: "Orden rechazada",
};

function deploymentMode(mode: string): string {
  return mode === "live" ? "cuenta real/demo" : "simulación";
}

async function deploymentContext(deploymentId: string) {
  return prisma.deployment.findUnique({
    where: { id: deploymentId },
    select: {
      id: true,
      userId: true,
      symbol: true,
      mode: true,
      botName: true,
      version: {
        select: { strategy: { select: { name: true } } },
      },
    },
  });
}

/**
 * Avisa de un evento ligado a un despliegue. Los datos se leen aquí para que
 * el runtime no tenga que arrastrar la estrategia por todas partes.
 */
export async function notifyDeploymentEvent(
  deploymentId: string,
  type: DeploymentNotificationType,
  message: string,
): Promise<void> {
  const deployment = await deploymentContext(deploymentId);
  if (!deployment) return;

  const strategy = deployment.version.strategy.name;
  const label = strategy || deployment.botName || deployment.symbol;

  fireNotification(deployment.userId, {
    type,
    title: TITLES[type],
    body: `${label} · ${deployment.symbol} (${deploymentMode(deployment.mode)})\n${message}`,
    severity:
      type === "bot_stopped"
        ? "info"
        : type === "order_rejected"
          ? "warning"
          : "critical",
    url: `/operar/${deployment.id}`,
    data: {
      deploymentId: deployment.id,
      symbol: deployment.symbol,
      mode: deployment.mode,
      botName: deployment.botName,
    },
  });
}

export function notifyPilotDailyLoss(input: {
  userId: string;
  botName: string;
  symbols: string[];
  message: string;
}): void {
  fireNotification(input.userId, {
    type: "daily_loss",
    title: "Límite diario del piloto alcanzado",
    body: `${input.botName}: ${input.message}${
      input.symbols.length ? `\nMercados: ${input.symbols.join(", ")}` : ""
    }`,
    severity: "critical",
    url: "/riesgo",
    data: { botName: input.botName, symbols: input.symbols },
  });
}

export function notifyRunnerDown(input: {
  userId: string;
  host: string;
  account: string;
  lastSeenAt: Date;
}): void {
  const since = input.lastSeenAt.toISOString();
  fireNotification(input.userId, {
    type: "runner_down",
    title: "Runner desconectado",
    body: `El PC ${input.host || ""} no envía latidos desde ${since}.${
      input.account ? ` Cuenta: ${input.account}.` : ""
    } Comprueba que Oryon siga abierto y conectado a MetaTrader.`,
    severity: "critical",
    url: "/bot",
    data: { host: input.host, account: input.account, lastSeenAt: since },
  });
}

export function notifySignalExecuted(input: {
  userId: string;
  chatTitle: string;
  action: string;
  symbol: string;
  side: string;
  ticket?: string;
  reason?: string;
}): void {
  const action =
    input.action === "open"
      ? `Entrada ${input.side || ""}`.trim()
      : input.action === "close"
        ? "Cierre"
        : "Modificación";
  const detail = [input.symbol, input.ticket ? `ticket ${input.ticket}` : ""]
    .filter(Boolean)
    .join(" · ");

  fireNotification(input.userId, {
    type: "signal_executed",
    title: "Señal ejecutada",
    body: `${input.chatTitle || "Telegram"}: ${action}${
      detail ? ` (${detail})` : ""
    }.${input.reason ? ` ${input.reason}` : ""}`,
    severity: "info",
    url: "/copy",
    data: {
      action: input.action,
      symbol: input.symbol,
      side: input.side,
      ticket: input.ticket ?? null,
    },
  });
}

export function notifyMonitorAlert(input: {
  userId: string;
  monitorId: string;
  name: string;
  title: string;
  summary: string;
  regime: string;
}): void {
  fireNotification(input.userId, {
    type: "monitor_alert",
    title: input.title,
    body: `${input.name}: ${input.summary}${
      input.regime ? `\nRégimen actual: ${input.regime}.` : ""
    }`,
    severity: "warning",
    url: `/monitor/${input.monitorId}`,
    data: {
      monitorId: input.monitorId,
      name: input.name,
      regime: input.regime,
    },
  });
}

export function notifySignalRejected(input: {
  userId: string;
  chatTitle: string;
  action: string;
  symbol: string;
  error: string;
}): void {
  fireNotification(input.userId, {
    type: "order_rejected",
    title: "Orden rechazada",
    body: `${input.chatTitle || "Telegram"}${input.symbol ? ` · ${input.symbol}` : ""}: ${input.error}`,
    severity: "warning",
    url: "/copy",
    data: {
      action: input.action,
      symbol: input.symbol,
      error: input.error,
    },
  });
}
