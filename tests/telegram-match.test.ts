import { describe, expect, it } from "vitest";
import { senderAllowed } from "@/lib/telegram/match";

const message = (senderId: string, chatId: string, title = "Canal", username = "") => ({
  senderId,
  chatId,
  chatTitle: title,
  chatUsername: username,
});

describe("lista blanca de Telegram", () => {
  it("deja pasar a un remitente concreto en cualquier chat", () => {
    expect(
      senderAllowed(
        { senderId: "42", chatRef: "" },
        message("42", "-100123", "Señales Oryon"),
      ),
    ).toBe(true);
  });

  it("no deja pasar a otro remitente", () => {
    expect(
      senderAllowed(
        { senderId: "42", chatRef: "" },
        message("99", "-100123", "Señales Oryon"),
      ),
    ).toBe(false);
  });

  it("respeta el chat cuando la regla lo fija", () => {
    expect(
      senderAllowed(
        { senderId: "42", chatRef: "-100123" },
        message("42", "-100123"),
      ),
    ).toBe(true);
    expect(
      senderAllowed(
        { senderId: "42", chatRef: "-100123" },
        message("42", "-100999"),
      ),
    ).toBe(false);
  });

  it("una regla sin remitente lee todo un chat concreto", () => {
    expect(
      senderAllowed(
        { senderId: "", chatRef: "-100123" },
        message("1", "-100123", "Canal de señales"),
      ),
    ).toBe(true);
    expect(
      senderAllowed(
        { senderId: "", chatRef: "-100123" },
        message("2", "-100123", "Canal de señales"),
      ),
    ).toBe(true);
    expect(
      senderAllowed(
        { senderId: "", chatRef: "-100123" },
        message("1", "-100999", "Otro canal"),
      ),
    ).toBe(false);
  });

  it("nunca lee todos los chats si falta el chat en la regla", () => {
    expect(
      senderAllowed(
        { senderId: "", chatRef: "" },
        message("1", "-100123", "Canal"),
      ),
    ).toBe(false);
  });

  it("acepta el chat por @usuario o por título", () => {
    expect(
      senderAllowed(
        { senderId: "7", chatRef: "@Oryon" },
        message("7", "-100123", "Señales Oryon", "oryon"),
      ),
    ).toBe(true);
    expect(
      senderAllowed(
        { senderId: "7", chatRef: "@Oryon" },
        message("7", "-100123", "Otra cosa", "otro"),
      ),
    ).toBe(false);
  });
});
