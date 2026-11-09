import { getApiUser } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureBillingSchema } from "@/lib/billing/schema";
import { FOUNDER_SLOTS } from "@/lib/billing/plans";
import { isEmail } from "@/lib/email/settings";
import { limitIpAction } from "@/lib/rate-limit";

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const limited = await limitIpAction(
    request,
    "waitlist",
    10,
    15 * 60_000,
    "Demasiadas solicitudes desde esta conexión. Espera un momento.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const email = text(payload.email, 160).toLowerCase();
  const name = text(payload.name, 80);
  const message = text(payload.message, 500);
  const plan = payload.plan === "team" ? "team" : "pro";
  const source = text(payload.source, 40) || "precios";

  if (!isEmail(email)) {
    return Response.json(
      { ok: false, error: "Escribe un correo válido." },
      { status: 400 },
    );
  }

  if (payload.consent !== true) {
    return Response.json(
      {
        ok: false,
        error:
          "Marca la casilla para que podamos avisarte cuando abramos el pago.",
      },
      { status: 422 },
    );
  }

  await ensureBillingSchema();
  const user = await getApiUser();

  try {
    await prisma.waitlistEntry.upsert({
      where: { email_plan: { email, plan } },
      create: {
        email,
        name,
        plan,
        message,
        source,
        userId: user?.id ?? null,
        consentAt: new Date(),
      },
      update: {
        name: name || undefined,
        message: message || undefined,
        source,
        consentAt: new Date(),
        ...(user ? { userId: user.id } : {}),
      },
    });
  } catch {
    return Response.json(
      { ok: false, error: "No se pudo guardar la solicitud." },
      { status: 500 },
    );
  }

  const position = await prisma.waitlistEntry.count({ where: { plan } });
  return Response.json({
    ok: true,
    plan,
    position,
    founder: position <= FOUNDER_SLOTS,
    message:
      position <= FOUNDER_SLOTS
        ? "Plaza reservada para el precio fundador. Te avisaremos cuando abramos el pago."
        : "Estás en la lista. Te avisaremos cuando abramos nuevas plazas.",
  });
}
