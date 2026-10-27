import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

const STATUSES = new Set(["watching", "copied", "paused"]);

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as { signalId?: unknown; status?: unknown; notes?: unknown };
  const signalId = typeof payload.signalId === "string" ? payload.signalId : "";
  const status =
    typeof payload.status === "string" && STATUSES.has(payload.status)
      ? payload.status
      : "watching";

  if (!signalId) {
    return Response.json(
      { ok: false, error: "Falta la señal." },
      { status: 400 },
    );
  }

  const signal = await prisma.copySignal.findUnique({
    where: { id: signalId },
    select: { id: true },
  });
  if (!signal) {
    return Response.json(
      { ok: false, error: "Esa señal no está en el catálogo. Actualízalo." },
      { status: 404 },
    );
  }

  const follow = await prisma.copyFollow.upsert({
    where: { userId_signalId: { userId: user.id, signalId } },
    create: {
      userId: user.id,
      signalId,
      status,
      copySince: status === "copied" ? new Date() : null,
      notes: typeof payload.notes === "string" ? payload.notes.slice(0, 500) : "",
    },
    update: {
      status,
      ...(status === "copied" ? { copySince: new Date() } : {}),
    },
  });

  return Response.json({ ok: true, follow });
}

export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const signalId = new URL(request.url).searchParams.get("signalId") ?? "";
  if (!signalId) {
    return Response.json(
      { ok: false, error: "Falta la señal." },
      { status: 400 },
    );
  }

  await prisma.copyFollow.deleteMany({ where: { userId: user.id, signalId } });
  return Response.json({ ok: true });
}
