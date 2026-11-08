/**
 * Borrado de despliegues.
 *
 * Si un despliegue está en marcha se detiene antes de borrarlo. Si tiene una
 * posición abierta se cierra para no dejarla huérfana.
 */

import { prisma } from "@/lib/db";
import { stopDeployment } from "@/lib/live/runtime";
import {
  deleteLiveDeployment,
  ensureLiveSchema,
} from "@/lib/persistence/live";

export interface RemoveDeploymentsResult {
  ok: boolean;
  deleted: number;
  errors: string[];
}

interface RemoveOptions {
  ids?: string[];
  botName?: string;
  onlyPilots?: boolean;
}

export async function removeDeployments(
  userId: string,
  options: RemoveOptions = {},
): Promise<RemoveDeploymentsResult> {
  await ensureLiveSchema();

  const rows = await prisma.deployment.findMany({
    where: {
      userId,
      ...(options.ids ? { id: { in: options.ids } } : {}),
      ...(options.botName !== undefined ? { botName: options.botName } : {}),
      ...(options.onlyPilots ? { botName: { not: "" } } : {}),
    },
    select: { id: true, status: true },
  });

  let deleted = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      if (row.status === "running") {
        await stopDeployment(row.id, {
          closePosition: true,
          reason: "borrado",
        });
      }

      const result = await deleteLiveDeployment(userId, row.id);
      if (result.ok) {
        deleted += 1;
      } else {
        errors.push(result.error ?? "No se pudo eliminar el despliegue.");
      }
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el despliegue.",
      );
    }
  }

  return { ok: errors.length === 0, deleted, errors };
}
