import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const data = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      strategies: {
        include: {
          versions: {
            include: {
              runs: true,
            },
          },
        },
      },
      deployments: {
        include: {
          orders: true,
          events: true,
          snapshots: true,
        },
      },
      aiProposals: true,
    },
  });

  const exportData = {
    exportedAt: new Date().toISOString(),
    user: {
      id: data?.id ?? user.id,
      email: data?.email ?? user.email,
      name: data?.name ?? user.name,
      createdAt: data?.createdAt ?? null,
    },
    strategies: data?.strategies ?? [],
    deployments: data?.deployments ?? [],
    aiProposals: data?.aiProposals ?? [],
  };

  const body = JSON.stringify(exportData, null, 2);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="oryon-export-${Date.now()}.json"`,
    },
  });
}
