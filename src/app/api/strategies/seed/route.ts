import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkQuota } from "@/lib/billing/quota";
import { seedPresets } from "@/lib/persistence/mutations";

export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const quota = await checkQuota(user.id, "strategies");
  const remaining = Math.max(0, quota.limit - quota.used);
  const result = await seedPresets(user.id, remaining);
  return Response.json({
    ...result,
    remaining,
    plan: quota.planId,
    message:
      remaining <= 0
        ? "Has alcanzado el límite de estrategias de tu plan."
        : result.created === 0
          ? "No quedan ejemplos nuevos por importar."
          : `${result.created} ejemplos importados.`,
  });
}
