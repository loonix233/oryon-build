import { getServiceStatus } from "@/lib/trust/status";
import {
  betaMode,
  billingConfigured,
  stripeMode,
} from "@/lib/billing/plans";

/** Estado público del servicio para la página y para monitores. */
export async function GET() {
  const status = await getServiceStatus();
  return Response.json(
    {
      ok: true,
      ...status,
      // Solo el modo (prueba/real), nunca la clave. Sirve para comprobar el
      // despliegue sin entrar en el panel de Stripe.
      billing: {
        beta: betaMode(),
        configured: billingConfigured(),
        mode: stripeMode(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
