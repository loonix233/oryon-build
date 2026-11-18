import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/mailer";
import { logWarn } from "@/lib/observability/logger";

/**
 * Registro propio de errores del servidor.
 *
 * Next llama a `onRequestError` cuando una ruta o un render falla. Guardamos
 * una fila por huella (mismo tipo de fallo) en vez de una por error, avisamos
 * por correo al operador la primera vez que aparece y dejamos el detalle en
 * `/errores`. Así no hace falta una cuenta de Sentry/GlitchTip: el aviso sigue
 * llegando y los datos no salen de nuestra base.
 *
 * Nada de esto puede romper una respuesta: si la base falla, solo se escribe
 * en el log y se sigue.
 */
export interface ServerErrorInput {
  message: string;
  digest?: string;
  path?: string;
  method?: string;
}

const MAX_MESSAGE = 400;
const MAX_ROWS = 500;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const ALERT_COOLDOWN_MS = 10 * 60 * 1000;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

const lastAlertAt = new Map<string, number>();
let lastPruneAt = 0;

/** Quita rutas y correos: el registro no debe guardar datos personales. */
export function redactMessage(text: string): string {
  return (text.split(/\r?\n/, 1)[0] ?? "")
    .replace(/[A-Za-z]:\\[^\s"']+/g, "<ruta>")
    .replace(/\/(?:Users|home|var|tmp|opt)\/[^\s"']+/g, "<ruta>")
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "<correo>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MESSAGE);
}

/** Huella estable: mismo fallo en la misma ruta = misma fila. */
export function errorFingerprint(input: ServerErrorInput): string {
  const base = [
    input.digest ?? "",
    input.path ?? "",
    input.method ?? "",
    redactMessage(input.message),
  ].join("|");
  return createHash("sha256").update(base).digest("hex").slice(0, 32);
}

function alertRecipient(): string {
  return (
    process.env.ORYON_CONTACT_TO ??
    process.env.ORYON_LEGAL_EMAIL ??
    ""
  ).trim();
}

async function notifyOwner(input: {
  fingerprint: string;
  message: string;
  path: string;
  method: string;
  count: number;
}): Promise<void> {
  const to = alertRecipient();
  if (!to) return;

  const now = Date.now();
  if (now - (lastAlertAt.get(input.fingerprint) ?? 0) < ALERT_COOLDOWN_MS) return;
  lastAlertAt.set(input.fingerprint, now);

  const where = [input.method, input.path].filter(Boolean).join(" ");
  try {
    await sendEmail({
      to,
      subject: `[Oryon] Error en ${where || "la app"}`,
      text: [
        `Ruta: ${where || "(desconocida)"}`,
        `Veces: ${input.count}`,
        `Huella: ${input.fingerprint}`,
        "",
        input.message,
        "",
        "Detalle y resto de errores: /errores",
      ].join("\n"),
      html: [
        `<p><strong>Ruta:</strong> ${escapeHtml(where || "(desconocida)")}</p>`,
        `<p><strong>Veces:</strong> ${input.count}</p>`,
        `<p><strong>Huella:</strong> <code>${input.fingerprint}</code></p>`,
        `<pre>${escapeHtml(input.message)}</pre>`,
        `<p><a href="${escapeHtml(
          `${(process.env.ORYON_APP_URL ?? "https://oryon-six.vercel.app").replace(/\/$/, "")}/errores`,
        )}">Ver el resto de errores</a></p>`,
      ].join(""),
    });
  } catch (error) {
    logWarn("No se pudo avisar del error por correo", {
      fingerprint: input.fingerprint,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function prune(): Promise<void> {
  const now = Date.now();
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;

  await prisma.errorLog.deleteMany({
    where: { lastSeenAt: { lt: new Date(now - RETENTION_MS) } },
  });

  const total = await prisma.errorLog.count();
  if (total <= MAX_ROWS) return;

  const old = await prisma.errorLog.findMany({
    orderBy: { lastSeenAt: "asc" },
    take: total - MAX_ROWS,
    select: { id: true },
  });
  if (old.length === 0) return;
  await prisma.errorLog.deleteMany({
    where: { id: { in: old.map((row) => row.id) } },
  });
}

/** Guarda el error agrupado. Nunca lanza. */
export async function recordServerError(input: ServerErrorInput): Promise<void> {
  const message = redactMessage(input.message) || "Error sin mensaje";
  const fingerprint = errorFingerprint({ ...input, message });
  const now = new Date();

  try {
    const existing = await prisma.errorLog.findUnique({
      where: { fingerprint },
      select: { id: true },
    });

    if (existing) {
      await prisma.errorLog.update({
        where: { fingerprint },
        data: { count: { increment: 1 }, lastSeenAt: now, message },
      });
      return;
    }

    const created = await prisma.errorLog.create({
      data: {
        fingerprint,
        message,
        digest: (input.digest ?? "").slice(0, 120),
        path: (input.path ?? "").slice(0, 300),
        method: (input.method ?? "").slice(0, 12),
      },
    });

    await prune();
    await notifyOwner({
      fingerprint,
      message,
      path: created.path,
      method: created.method,
      count: 1,
    });
  } catch (error) {
    // Carrera entre dos errores iguales: la fila ya existe, no es un problema.
    const code = (error as { code?: string }).code;
    if (code === "P2002") return;

    logWarn("No se pudo registrar el error del servidor", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

export interface ErrorLogRow {
  id: string;
  message: string;
  path: string;
  method: string;
  count: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

/** Últimos errores, primero los más recientes. */
export async function listRecentErrors(limit = 50): Promise<ErrorLogRow[]> {
  return prisma.errorLog.findMany({
    orderBy: { lastSeenAt: "desc" },
    take: limit,
    select: {
      id: true,
      message: true,
      path: true,
      method: true,
      count: true,
      firstSeenAt: true,
      lastSeenAt: true,
    },
  });
}
