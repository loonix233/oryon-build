import type { PlanLimits } from "@/lib/billing/plans";
import type { QuotaCheck, UsageSummary } from "@/lib/billing/quota";
import {
  DEFAULT_RUNNER_URL,
  isPaired,
  readRunnerCredentials,
} from "@/lib/runner/device";

/**
 * Cuotas verificadas contra la web.
 *
 * La app de escritorio guarda sus datos en una SQLite local. Si la cuota se
 * calculase ahí, bastaría con editar `oryon.db` para saltársela. Por eso, en
 * escritorio, la cuota la decide el servidor con el token del PC emparejado:
 * el PC solo obedece la respuesta.
 *
 * Sin conexión no se inventa un permiso: se bloquea la acción con un mensaje
 * claro. Así no hay hueco para desconectar el cable y operar sin límite.
 */

export function isDesktopRuntime(): boolean {
  return (
    process.env.ORYON_DESKTOP === "1" ||
    process.env.ORYON_SINGLE_USER === "true"
  );
}

type RemotePayload =
  | { ok: true; summary: UsageSummary }
  | { ok: true; check: QuotaCheck; already?: boolean };

async function remoteQuota(
  body: Record<string, unknown>,
): Promise<RemotePayload | null> {
  let credentials: { url: string; token: string };
  try {
    credentials = await readRunnerCredentials();
  } catch {
    return null;
  }

  if (!isPaired(credentials)) return null;

  // El dominio viejo de Vercel sigue apuntando a la misma base, pero el
  // canónico es el que siempre está en pie.
  const base = credentials.url.endsWith(".vercel.app")
    ? DEFAULT_RUNNER_URL
    : credentials.url;

  try {
    const response = await fetch(`${base}/api/runner/quota`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${credentials.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as RemotePayload | null;
    return payload?.ok ? payload : null;
  } catch {
    return null;
  }
}

/** Resumen real del plan (uso, límites y reinicios) según la web. */
export async function remoteUsageSummary(): Promise<UsageSummary | null> {
  const payload = await remoteQuota({ mode: "summary" });
  return payload && "summary" in payload ? payload.summary : null;
}

/** Consulta si cabe una unidad más, sin consumirla. */
export async function remoteCheckQuota(
  key: keyof PlanLimits,
  extra = 0,
): Promise<QuotaCheck | null> {
  const payload = await remoteQuota({
    mode: "check",
    key,
    amount: Math.max(0, extra),
  });
  return payload && "check" in payload ? payload.check : null;
}

/**
 * Comprueba y consume en el servidor. `eventKey` lo hace idempotente: repetir
 * el mismo arranque no vuelve a gastar cuota y reiniciar un despliegue sigue
 * permitido aunque ya se haya alcanzado el tope.
 */
export async function remoteConsumeQuota(
  key: keyof PlanLimits,
  amount = 1,
  eventKey?: string,
): Promise<QuotaCheck | null> {
  const payload = await remoteQuota({
    mode: "reserve",
    key,
    amount: Math.max(1, Math.trunc(amount)),
    eventKey: eventKey ?? "",
  });
  return payload && "check" in payload ? payload.check : null;
}
