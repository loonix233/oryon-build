import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { createJournalEntry } from "@/lib/journal/store";
import { journalEntrySchema } from "@/lib/journal/schema";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { limitUserAction } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol")?.trim().toUpperCase() ?? "";
  const tag = url.searchParams.get("tag")?.trim() ?? "";

  const entries = await prisma.tradeJournalEntry.findMany({
    where: {
      userId: user.id,
      ...(symbol ? { symbol } : {}),
      ...(tag ? { tags: { contains: tag } } : {}),
    },
    orderBy: [{ closedAt: "desc" }, { createdAt: "desc" }],
    take: 200,
  });

  return Response.json({ ok: true, entries });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "journal-create",
    120,
    60 * 60_000,
    "Has guardado demasiadas entradas seguidas. Espera un rato.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const parsed = journalEntrySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: "Entrada de diario no válida.",
        issues: parsed.error.issues.map((issue) => issue.message),
      },
      { status: 422 },
    );
  }

  const result = await createJournalEntry(user.id, parsed.data);
  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: 400 },
    );
  }
  return Response.json({ ok: true, id: result.id }, { status: 201 });
}
