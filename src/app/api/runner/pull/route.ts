import { prisma } from "@/lib/db";
import { authorizeRunner } from "@/lib/runner/auth";
import {
  ensureRunnerWatchdog,
  noteRunnerHeartbeat,
} from "@/lib/runner/watchdog";
import { pullTesterJob } from "@/lib/tester/store";

/** El PC pregunta qué debe ejecutar. */
export async function GET(request: Request) {
  const auth = await authorizeRunner(request);
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  // Pedir trabajo también demuestra que el PC sigue vivo.
  ensureRunnerWatchdog();
  noteRunnerHeartbeat(auth.userId);

  // El PC solo pide trabajo de pruebas cuando está libre. Así una prueba larga
  // no bloquea el piloto ni deja trabajos marcados como «en curso» sin dueño.
  const tester = new URL(request.url).searchParams.get("tester");
  if (tester === "1") {
    const job = await pullTesterJob(auth.userId);
    return Response.json({ ok: true, job });
  }

  const bot = await prisma.remoteBot.findUnique({
    where: { userId: auth.userId },
  });

  if (!bot) {
    return Response.json({
      ok: true,
      config: {
        enabled: false,
        versionId: "",
        strategyName: "",
        symbols: [],
        riskPct: 3,
        maxDailyLossPct: 3,
        updatedAt: null,
      },
    });
  }

  let symbols: string[] = [];
  try {
    const parsed = JSON.parse(bot.symbols) as unknown;
    if (Array.isArray(parsed)) {
      symbols = parsed.filter(
        (item): item is string => typeof item === "string",
      );
    }
  } catch {
    symbols = [];
  }

  return Response.json({
    ok: true,
    config: {
      enabled: bot.enabled,
      versionId: bot.versionId,
      strategyName: bot.strategyName,
      symbols,
      riskPct: bot.riskPct,
      maxDailyLossPct: bot.maxDailyLossPct,
      updatedAt: bot.updatedAt,
    },
  });
}
