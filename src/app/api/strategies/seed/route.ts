import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { seedPresets } from "@/lib/persistence/mutations";

export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const result = await seedPresets(user.id);
  return Response.json(result);
}
