import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  normalizeTags,
  type JournalEntryInput,
  type JournalEntryUpdate,
} from "@/lib/journal/schema";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

function dateValue(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function validLinks(
  userId: string,
  input: JournalEntryInput | JournalEntryUpdate,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (input.deploymentId) {
    const row = await prisma.deployment.findFirst({
      where: { id: input.deploymentId, userId },
      select: { id: true },
    });
    if (!row) return { ok: false, error: "El despliegue no existe." };
  }
  if (input.orderId) {
    const row = await prisma.liveOrder.findFirst({
      where: { id: input.orderId, deployment: { userId } },
      select: { id: true },
    });
    if (!row) return { ok: false, error: "La orden no existe." };
  }
  if (input.strategyId) {
    const row = await prisma.strategy.findFirst({
      where: { id: input.strategyId, userId },
      select: { id: true },
    });
    if (!row) return { ok: false, error: "La estrategia no existe." };
  }
  if (input.versionId) {
    const row = await prisma.strategyVersion.findFirst({
      where: { id: input.versionId, strategy: { userId } },
      select: { id: true },
    });
    if (!row) return { ok: false, error: "La versión no existe." };
  }
  return { ok: true };
}

export async function createJournalEntry(
  userId: string,
  input: JournalEntryInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await ensureTradingFeatureSchema();
  const links = await validLinks(userId, input);
  if (!links.ok) return links;

  try {
    const row = await prisma.tradeJournalEntry.create({
      data: {
        userId,
        deploymentId: input.deploymentId ?? null,
        orderId: input.orderId ?? null,
        strategyId: input.strategyId ?? null,
        versionId: input.versionId ?? null,
        symbol: input.symbol.toUpperCase(),
        side: input.side,
        setup: input.setup,
        tags: normalizeTags(input.tags),
        notes: input.notes,
        lesson: input.lesson,
        screenshotUrl: input.screenshotUrl,
        screenshotAlt: input.screenshotAlt,
        pnl: input.pnl ?? null,
        pnlPct: input.pnlPct ?? null,
        openedAt: dateValue(input.openedAt) ?? null,
        closedAt: dateValue(input.closedAt) ?? null,
        rating: input.rating ?? null,
      },
      select: { id: true },
    });
    return { ok: true, id: row.id };
  } catch {
    return { ok: false, error: "No se pudo guardar la entrada." };
  }
}

export async function updateJournalEntry(
  userId: string,
  id: string,
  input: JournalEntryUpdate,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureTradingFeatureSchema();
  const existing = await prisma.tradeJournalEntry.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) return { ok: false, error: "La entrada no existe." };

  const links = await validLinks(userId, input);
  if (!links.ok) return links;

  const data: Prisma.TradeJournalEntryUpdateInput = {};
  if (input.symbol !== undefined) data.symbol = input.symbol.toUpperCase();
  if (input.side !== undefined) data.side = input.side;
  if (input.setup !== undefined) data.setup = input.setup;
  if (input.tags !== undefined) data.tags = normalizeTags(input.tags);
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.lesson !== undefined) data.lesson = input.lesson;
  if (input.screenshotUrl !== undefined) data.screenshotUrl = input.screenshotUrl;
  if (input.screenshotAlt !== undefined) data.screenshotAlt = input.screenshotAlt;
  if (input.pnl !== undefined) data.pnl = input.pnl;
  if (input.pnlPct !== undefined) data.pnlPct = input.pnlPct;
  if (input.openedAt !== undefined) data.openedAt = dateValue(input.openedAt) ?? null;
  if (input.closedAt !== undefined) data.closedAt = dateValue(input.closedAt) ?? null;
  if (input.rating !== undefined) data.rating = input.rating;
  if (input.deploymentId !== undefined) {
    data.deployment = input.deploymentId
      ? { connect: { id: input.deploymentId } }
      : { disconnect: true };
  }
  if (input.orderId !== undefined) {
    data.order = input.orderId
      ? { connect: { id: input.orderId } }
      : { disconnect: true };
  }
  if (input.strategyId !== undefined) {
    data.strategy = input.strategyId
      ? { connect: { id: input.strategyId } }
      : { disconnect: true };
  }
  if (input.versionId !== undefined) {
    data.version = input.versionId
      ? { connect: { id: input.versionId } }
      : { disconnect: true };
  }

  try {
    await prisma.tradeJournalEntry.update({ where: { id }, data });
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo actualizar la entrada." };
  }
}

export async function deleteJournalEntry(
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureTradingFeatureSchema();
  const deleted = await prisma.tradeJournalEntry.deleteMany({
    where: { id, userId },
  });
  return deleted.count > 0
    ? { ok: true }
    : { ok: false, error: "La entrada no existe." };
}
