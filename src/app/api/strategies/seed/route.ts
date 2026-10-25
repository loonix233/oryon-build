import { seedPresets } from "@/lib/persistence/mutations";

export async function POST() {
  const result = await seedPresets();
  return Response.json(result);
}
