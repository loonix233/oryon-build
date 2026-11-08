import { describe, expect, it } from "vitest";
import {
  isEmail,
  isEventEnabled,
  isHttpUrl,
  isTelegramTarget,
  publicSettings,
} from "@/lib/notifications/settings";

const allEvents = {
  botStopped: true,
  botFailed: true,
  dailyLoss: true,
  runnerDown: true,
  signalExecuted: true,
  orderRejected: true,
};

describe("notification settings", () => {
  it("maps every event type to its toggle", () => {
    expect(isEventEnabled(allEvents, "bot_stopped")).toBe(true);
    expect(isEventEnabled(allEvents, "bot_failed")).toBe(true);
    expect(isEventEnabled(allEvents, "daily_loss")).toBe(true);
    expect(isEventEnabled(allEvents, "runner_down")).toBe(true);
    expect(isEventEnabled(allEvents, "signal_executed")).toBe(true);
    expect(isEventEnabled(allEvents, "order_rejected")).toBe(true);

    expect(
      isEventEnabled({ ...allEvents, orderRejected: false }, "order_rejected"),
    ).toBe(false);
    expect(
      isEventEnabled({ ...allEvents, runnerDown: false }, "runner_down"),
    ).toBe(false);
  });

  it("validates email and webhook destinations", () => {
    expect(isEmail("hugo@example.com")).toBe(true);
    expect(isEmail("no-es-un-correo")).toBe(false);
    expect(isHttpUrl("https://example.com/hook")).toBe(true);
    expect(isHttpUrl("http://localhost:9000/hook")).toBe(true);
    expect(isHttpUrl("ftp://example.com/hook")).toBe(false);
    expect(isHttpUrl("no-es-una-url")).toBe(false);
  });

  it("accepts numeric, @user and group Telegram targets", () => {
    expect(isTelegramTarget("")).toBe(true);
    expect(isTelegramTarget("123456789")).toBe(true);
    expect(isTelegramTarget("-1001234567890")).toBe(true);
    expect(isTelegramTarget("@oryon_alertas")).toBe(true);
    expect(isTelegramTarget("no vale con espacios")).toBe(false);
  });

  it("never returns the webhook secret, only whether it exists", () => {
    const view = publicSettings({
      emailEnabled: true,
      emailTo: "",
      telegramEnabled: false,
      telegramChatId: "",
      webhookEnabled: true,
      webhookUrl: "https://example.com/hook",
      webhookSecret: "super-secreto",
      pushEnabled: true,
      botStopped: true,
      botFailed: true,
      dailyLoss: true,
      runnerDown: true,
      signalExecuted: true,
      orderRejected: true,
    });

    expect(view.hasWebhookSecret).toBe(true);
    expect(view).not.toHaveProperty("webhookSecret");
  });
});
