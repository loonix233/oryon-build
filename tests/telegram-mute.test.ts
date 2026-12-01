import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    telegramChat: { findUnique: vi.fn() },
    telegramChannel: { findFirst: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";
import { chatIsMuted } from "@/lib/telegram/mute";

const findChat = vi.mocked(prisma.telegramChat.findUnique);
const findChannel = vi.mocked(prisma.telegramChannel.findFirst);

afterEach(() => {
  findChat.mockReset();
  findChannel.mockReset();
});

describe("silenciar un chat de Telegram", () => {
  it("bloquea un grupo o canal silenciado en el panel", async () => {
    findChat.mockResolvedValue({ enabled: false } as never);
    findChannel.mockResolvedValue(null);

    await expect(chatIsMuted("user-1", "-100123")).resolves.toBe(true);
  });

  it("deja pasar un chat activado", async () => {
    findChat.mockResolvedValue({ enabled: true } as never);
    findChannel.mockResolvedValue(null);

    await expect(chatIsMuted("user-1", "-100123")).resolves.toBe(false);
  });

  it("bloquea también un canal público apagado", async () => {
    findChat.mockResolvedValue(null);
    findChannel.mockResolvedValue({ enabled: false } as never);

    await expect(chatIsMuted("user-1", "-100999")).resolves.toBe(true);
  });

  it("no toca los chats privados de personas", async () => {
    findChat.mockResolvedValue(null);
    findChannel.mockResolvedValue(null);

    await expect(chatIsMuted("user-1", "42")).resolves.toBe(false);
  });

  it("no rompe si la tabla aún no existe", async () => {
    findChat.mockRejectedValue(new Error("no such table"));
    findChannel.mockResolvedValue(null);

    await expect(chatIsMuted("user-1", "-100123")).resolves.toBe(false);
  });
});
