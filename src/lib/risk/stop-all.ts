import { stopMirror } from "@/lib/copy/mirror";
import { prisma } from "@/lib/db";
import { bridgeClose } from "@/lib/live/bridge";
import { MIRROR_MAGIC, TELEGRAM_MAGIC } from "@/lib/live/magics";
import { stopDeployment } from "@/lib/live/runtime";
import { fireNotification } from "@/lib/notifications";
import { logInfo } from "@/lib/observability/logger";

export interface StopAllResult {
  stoppedDeployments: number;
  closedPositions: number;
  disabledRemote: boolean;
  disabledMirror: boolean;
  disabledTelegram: boolean;
  errors: string[];
}

const MAX_ERRORS = 8;

/**
 * Parada global de riesgo.
 *
 * - Detiene todos los despliegues activos y cierra sus posiciones.
 * - Cierra las posiciones que sigan abiertas con los magics de Oryon
 *   (despliegues, espejo y señales de Telegram). Nunca toca las operaciones
 *   manuales del usuario, que tienen otro magic.
 * - Desactiva el piloto remoto, el espejo y la ejecución automática de
 *   Telegram para que no vuelvan a arrancar solos.
 *
 * No borra estrategias, despliegues ni historial.
 */
export async function stopAllForUser(
  userId: string,
  reason = "parada global de riesgo",
): Promise<StopAllResult> {
  const errors: string[] = [];
  const addError = (message: string) => {
    if (!message || errors.includes(message) || errors.length >= MAX_ERRORS) {
      return;
    }
    errors.push(message);
  };

  const deployments = await prisma.deployment.findMany({
    where: { userId },
    select: {
      id: true,
      status: true,
      mode: true,
      magic: true,
    },
  });

  const active = deployments.filter(
    (deployment) =>
      deployment.status === "running" || deployment.status === "error",
  );

  let stoppedDeployments = 0;
  for (const deployment of active) {
    try {
      await stopDeployment(deployment.id, {
        closePosition: true,
        reason,
        notify: false,
      });
      stoppedDeployments += 1;
    } catch (error) {
      addError(
        `Detener despliegue: ${
          error instanceof Error ? error.message : "error desconocido"
        }`,
      );
    }
  }

  let closedPositions = 0;

  const closeMagic = async (magic: number, label: string) => {
    try {
      const result = await bridgeClose({ magic });
      for (const closed of result.closed) {
        if (closed.ok) {
          closedPositions += 1;
        } else {
          addError(
            `${label} ${closed.ticket}: ${
              closed.comment || "cierre rechazado"
            }`,
          );
        }
      }
    } catch (error) {
      addError(
        `Cerrar ${label}: ${
          error instanceof Error ? error.message : "puente no disponible"
        }`,
      );
    }
  };

  // Posiciones vivas restantes de cada despliegue (incluye despliegues ya
  // parados que hubieran dejado una posición huérfana).
  const liveMagics = [
    ...new Set(
      deployments
        .filter((deployment) => deployment.mode === "live")
        .map((deployment) => deployment.magic),
    ),
  ];
  for (const magic of liveMagics) {
    await closeMagic(magic, `despliegue ${magic}`);
  }

  // Espejo
  let disabledMirror = false;
  try {
    const mirror = await stopMirror(userId, reason);
    disabledMirror = mirror.disabled;
    closedPositions += mirror.closed;
    for (const error of mirror.errors) addError(`Espejo: ${error}`);
  } catch (error) {
    addError(
      `Espejo: ${error instanceof Error ? error.message : "error desconocido"}`,
    );
  }
  await closeMagic(MIRROR_MAGIC, "espejo");

  // Señales de Telegram
  let disabledTelegram = false;
  try {
    const result = await prisma.telegramAccount.updateMany({
      where: { userId, autoExecuteEnabled: true },
      data: { autoExecuteEnabled: false },
    });
    disabledTelegram = result.count > 0;
  } catch (error) {
    addError(
      `Telegram: ${
        error instanceof Error ? error.message : "error desconocido"
      }`,
    );
  }
  await closeMagic(TELEGRAM_MAGIC, "Telegram");

  // Piloto remoto: que el PC no lo vuelva a arrancar al consultar la web.
  let disabledRemote = false;
  try {
    const result = await prisma.remoteBot.updateMany({
      where: { userId, enabled: true },
      data: { enabled: false },
    });
    disabledRemote = result.count > 0;
  } catch (error) {
    addError(
      `Piloto remoto: ${
        error instanceof Error ? error.message : "error desconocido"
      }`,
    );
  }

  logInfo("risk/stop-all", {
    userId,
    stoppedDeployments,
    closedPositions,
    disabledRemote,
    disabledMirror,
    disabledTelegram,
    errors: errors.length,
  });

  fireNotification(userId, {
    type: "bot_stopped",
    title: "Parada global completada",
    body: [
      `${stoppedDeployments} despliegue(s) detenido(s).`,
      `${closedPositions} posición(es) cerrada(s).`,
      disabledRemote ? "Piloto remoto desactivado." : "",
      disabledMirror ? "Espejo desactivado." : "",
      disabledTelegram ? "Telegram desactivado." : "",
      errors.length > 0 ? `${errors.length} aviso(s) de error; revisa /riesgo.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    severity: errors.length > 0 ? "critical" : "warning",
    url: "/riesgo",
    data: {
      stoppedDeployments,
      closedPositions,
      disabledRemote,
      disabledMirror,
      disabledTelegram,
      errors: errors.length,
    },
  });

  return {
    stoppedDeployments,
    closedPositions,
    disabledRemote,
    disabledMirror,
    disabledTelegram,
    errors,
  };
}
