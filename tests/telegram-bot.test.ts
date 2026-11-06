import { describe, expect, it } from "vitest";
import { parseBotUpdate } from "@/lib/telegram/bot-parse";

describe("lectura de mensajes del bot", () => {
  it("lee un mensaje privado con texto", () => {
    const payload = parseBotUpdate({
      update_id: 1,
      message: {
        message_id: 10,
        date: 1_700_000_000,
        text: "open EURUSD",
        from: { id: 42, first_name: "Ana", last_name: "Gil", username: "ana" },
        chat: { id: 42, type: "private", first_name: "Ana", last_name: "Gil" },
      },
    });

    expect(payload).not.toBeNull();
    expect(payload).toMatchObject({
      chatId: "42",
      chatTitle: "Ana Gil",
      chatType: "private",
      senderId: "42",
      senderName: "Ana Gil",
      senderUsername: "ana",
      messageId: "10",
      text: "open EURUSD",
      photoFileId: "",
    });
  });

  it("en un grupo usa el id del remitente y el título del grupo", () => {
    const payload = parseBotUpdate({
      message: {
        message_id: 11,
        text: "BUY XAUUSD 2345 SL 2338 TP 2360",
        from: { id: 77, first_name: "Trader", username: "trader" },
        chat: { id: -100123, type: "supergroup", title: "Señales" },
      },
    });

    expect(payload).toMatchObject({
      chatId: "-100123",
      chatTitle: "Señales",
      chatType: "supergroup",
      senderId: "77",
      senderName: "Trader",
      senderUsername: "trader",
      text: "BUY XAUUSD 2345 SL 2338 TP 2360",
    });
  });

  it("en un canal la firma es el propio chat", () => {
    const payload = parseBotUpdate({
      channel_post: {
        message_id: 12,
        text: "SELL GBPUSD",
        chat: { id: -100999, type: "channel", title: "Canal privado" },
      },
    });

    expect(payload).toMatchObject({
      chatId: "-100999",
      senderId: "-100999",
      senderName: "Canal privado",
      chatType: "channel",
      text: "SELL GBPUSD",
    });
  });

  it("acepta foto con pie de foto", () => {
    const payload = parseBotUpdate({
      message: {
        message_id: 13,
        caption: "BUY EURUSD",
        from: { id: 5, first_name: "Ana" },
        chat: { id: 5, type: "private", first_name: "Ana" },
        photo: [
          { file_id: "small", file_size: 100 },
          { file_id: "big", file_size: 900 },
        ],
      },
    });

    expect(payload?.photoFileId).toBe("big");
    expect(payload?.text).toBe("BUY EURUSD");
  });

  it("ignora actualizaciones sin mensaje o sin contenido", () => {
    expect(parseBotUpdate({ update_id: 1 })).toBeNull();
    expect(
      parseBotUpdate({
        message: {
          message_id: 14,
          from: { id: 5 },
          chat: { id: 5, type: "private" },
        },
      }),
    ).toBeNull();
  });
});
