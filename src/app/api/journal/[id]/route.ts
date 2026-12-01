import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  deleteJournalEntry,
  updateJournalEntry,
} from "@/lib/journal/store";
import { journalEntryUpdateSchema } from "@/lib/journal/schema";
import { limitUserAction } from "@/lib/rate-limit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const { id } = await context.params;

  const limited = await limitUserAction(
    user.id,
    "journal-update",
    240,
    60 * 60_000,
    "Has cambiado demasiadas entradas seguidas. Espera un rato.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const parsed = journalEntryUpdateSchema.safeParse(body);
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

  const result = await updateJournalEntry(user.id, id, parsed.data);
  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: 404 },
    );
  }
  return Response.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  const { id } = await context.params;
  const result = await deleteJournalEntry(user.id, id);
  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: 404 },
    );
  }
  return Response.json({ ok: true });
}
