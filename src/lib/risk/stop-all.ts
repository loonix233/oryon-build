import { stopMirror } from "@/lib/copy/mirror";
import { prisma } from "@/lib/db";
import { bridgeClose, bridgePositions } from "@/lib/live/bridge";
import { MIRROR_MAGIC, TELEGRAM_MAGIC } from "@/lib/live/magics";
import { stopDeployment } from "@/lib/live/runtime";
import { fireNotification } from "@/lib/notifications";
import { logInfo } from "@/lib/observability/logger";

/** Qué posiciones se cierran al lanzar la parada global. */
export type StopScope = "oryon" | "manual" | "all";

export interface StopAllOptions {
  /**
   * `oryon`: solo posiciones con magic de Oryon (comportamiento clásico).
   * `manual`: solo las operaciones abiertas a mano por el usuario.
   * `all`: ambas.
   */
  scope?: StopScope;
  reason?: string;
}

export interface StopAllResult {
  scope: StopScope;
  stoppedDeployments: number;
  closedPositions: number;
  closedOryon: number;
  closedManual: number;
  disabledRemote: boolean;
  disabledMirror: boolean;
  disabledTelegram: boolean;
  errors: string[];
}

const MAX_ERRORS = 8;

/**
 * Parada global de riesgo.
 *
 * - Si el alcance incluye a Oryon, detiene los despliegues activos, cierra
 *   sus posiciones (despliegues, espejo y señales de Telegram) y desactiva el
 *   piloto remoto, el espejo y la ejecución automática de Telegram para que no
 *   vuelvan a arrancar solos.
 * - Si el alcance incluye las operaciones manuales, cierra las posiciones que
 *   no llevan un magic de Oryon, es decir, las que abrió el usuario a mano.
 *
 * No borra estrategias, despliegues ni historial.
 */
export async function stopAllForUser(
  userId: string,
  options: StopAllOptions = {},
): Promise<StopAllResult> {
  const scope: StopScope = options.scope ?? "oryon";
  const reason = options.reason ?? "parada global de riesgo";
  const closeOryon = scope === "oryon" || scope === "all";
  const closeManual = scope === "manual" || scope === "all";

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
  if (closeOryon) {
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
  }

  let closedOryon = 0;
  let closedManual = 0;

  const closeMagic = async (magic: number, label: string) => {
    try {
      const result = await bridgeClose({ magic });
      for (const closed of result.closed) {
        if (closed.ok) {
          closedOryon += 1;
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

  let disabledMirror = false;
  let disabledTelegram = false;
  let disabledRemote = false;

  if (closeOryon) {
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
    try {
      const mirror = await stopMirror(userId, reason);
      disabledMirror = mirror.disabled;
      closedOryon += mirror.closed;
      for (const error of mirror.errors) addError(`Espejo: ${error}`);
    } catch (error) {
      addError(
        `Espejo: ${error instanceof Error ? error.message : "error desconocido"}`,
      );
    }
    await closeMagic(MIRROR_MAGIC, "espejo");

    // Señales de Telegram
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
  }

  if (closeManual) {
    // Todo lo que no lleva un magic de Oryon se considera del usuario: sus
    // operaciones manuales y las de cualquier otro experto del terminal.
    const oryonMagics = new Set<number>([
      ...deployments.map((deployment) => deployment.magic),
      MIRROR_MAGIC,
      TELEGRAM_MAGIC,
    ]);

    try {
      const { positions } = await bridgePositions({});
      const manualPositions = positions.filter(
        (position) => !oryonMagics.has(position.magic),
      );

      for (const position of manualPositions) {
        try {
          const result = await bridgeClose({ ticket: position.ticket });
          const closed = result.closed[0];
          if (closed?.ok) {
            closedManual += 1;
          } else {
            addError(
              `Manual ${position.ticket}: ${
                closed?.comment || "cierre rechazado"
              }`,
            );
          }
        } catch (error) {
          addError(
            `Cerrar manual ${position.ticket}: ${
              error instanceof Error ? error.message : "cierre fallido"
            }`,
          );
        }
      }
    } catch (error) {
      addError(
        `Leer posiciones manuales: ${
          error instanceof Error ? error.message : "puente no disponible"
        }`,
      );
    }
  }

  const closedPositions = closedOryon + closedManual;

  logInfo("risk/stop-all", {
    userId,
    scope,
    stoppedDeployments,
    closedOryon,
    closedManual,
    disabledRemote,
    disabledMirror,
    disabledTelegram,
    errors: errors.length,
  });

  fireNotification(userId, {
    type: "bot_stopped",
    title:
      scope === "manual"
        ? "Operaciones manuales cerradas"
        : "Parada global completada",
    body: [
      closeOryon
        ? `${stoppedDeployments} despliegue(s) detenido(s).`
        : "",
      closeOryon ? `${closedOryon} posición(es) de Oryon cerrada(s).` : "",
      closeManual
        ? `${closedManual} operación(es) manual(es) cerrada(s).`
        : "",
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
      scope,
      stoppedDeployments,
      closedOryon,
      closedManual,
      disabledRemote,
      disabledMirror,
      disabledTelegram,
      errors: errors.length,
    },
  });

  return {
    scope,
    stoppedDeployments,
    closedPositions,
    closedOryon,
    closedManual,
    disabledRemote,
    disabledMirror,
    disabledTelegram,
    errors,
  };
}
