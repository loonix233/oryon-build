import { describe, expect, it } from "vitest";
import { normalizeChannelRef } from "@/lib/telegram/channel-ref";

describe("canales externos de Telegram", () => {
  it("acepta @usuario, usuario suelto y enlaces públicos", () => {
    expect(normalizeChannelRef("@senales_oryon")).toBe("@senales_oryon");
    expect(normalizeChannelRef("senales_oryon")).toBe("@senales_oryon");
    expect(normalizeChannelRef("https://t.me/senales_oryon")).toBe(
      "@senales_oryon",
    );
    expect(normalizeChannelRef("t.me/senales_oryon/")).toBe("@senales_oryon");
    expect(normalizeChannelRef("https://telegram.me/senales_oryon?ref=1")).toBe(
      "@senales_oryon",
    );
  });

  it("rechaza enlaces de invitación privados", () => {
    expect(normalizeChannelRef("https://t.me/+AbCdEf123456")).toBe("");
    expect(normalizeChannelRef("t.me/joinchat/AbCdEf123456")).toBe("");
  });

  it("rechaza texto que no es un canal", () => {
    expect(normalizeChannelRef("")).toBe("");
    expect(normalizeChannelRef("   ")).toBe("");
    expect(normalizeChannelRef("@a")).toBe("");
    expect(normalizeChannelRef("canal con espacios")).toBe("");
  });

  it("deja pasar ids numéricos por si ya están en la lista de chats", () => {
    expect(normalizeChannelRef("-1001234567890")).toBe("-1001234567890");
  });
});
