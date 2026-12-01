import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  normalizeUsername,
  USERNAME_TAKEN_ERROR,
  usernameTaken,
} from "@/lib/auth/username";
import { prisma } from "@/lib/db";
import { ensurePublicLibrarySchema } from "@/lib/library/schema";

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensurePublicLibrarySchema();

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      bio: true,
      createdAt: true,
      _count: { select: { strategies: true } },
    },
  });
  if (!profile) return unauthorizedResponse();

  const published = await prisma.strategyShare.count({
    where: {
      isPublic: true,
      version: { strategy: { userId: user.id } },
    },
  });

  return Response.json({
    ok: true,
    profile: {
      id: profile.id,
      name: profile.name,
      bio: profile.bio,
      createdAt: profile.createdAt,
      strategies: profile._count.strategies,
      published,
    },
  });
}

export async function PATCH(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensurePublicLibrarySchema();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const name = normalizeUsername(payload.name);
  const bio = text(payload.bio, 500);

  if (name && (await usernameTaken(name, user.id))) {
    return Response.json(
      { ok: false, error: USERNAME_TAKEN_ERROR },
      { status: 409 },
    );
  }

  const profile = await prisma.user.update({
    where: { id: user.id },
    data: { name: name || null, bio },
    select: { id: true, name: true, bio: true },
  });

  return Response.json({ ok: true, profile });
}
