import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import { dataDir } from "@/lib/runner/device";
import { ingestSignal } from "@/lib/telegram/ingest";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import { parseBotUpdate } from "@/lib/telegram/bot-parse";
import { resumeTelegram } from "@/lib/telegram/client";

/**
 * Bot propio (Bot API de Telegram).
 *
 * Es opcional. La vía principal para leer canales privados es la cuenta
 * personal: ya es miembro y recibe los mensajes sin que ningún bot tenga que
 * entrar ni ser administrador.
 *
 * Si hay token, el bot lee además los chats donde esté metido. Como puede
 * solaparse con la cuenta personal, `ingestSignal` descarta el mensaje repetido
 * antes de ejecutar nada.
 */

interface BotChat {
  id: string;
  title: string;
  type: string;
}

interface BotSender {
  id: string;
  name: string;
  username: string;
  chatId: string;
  chatTitle: string;
}

interface BotState {
  token: string;
  botId: string;
  username: string;
  canReadAll: boolean;
  active: boolean;
  lastError: string;
  offset: number;
  chats: Map<string, BotChat>;
  senders: Map<string, BotSender>;
  /** Identifica la tanda de polling actual; una tanda vieja ya no sigue. */
  runId: number;
  loop?: Promise<void>;
}

interface BotApi {
  ok: boolean;
  result?: unknown;
  description?: string;
}

const globalForBot = globalThis as unknown as { __oryonTelegramBot?: BotState };

function botState(): BotState {
  if (!globalForBot.__oryonTelegramBot) {
    globalForBot.__oryonTelegramBot = {
      token: "",
      botId: "",
      username: "",
      canReadAll: false,
      active: false,
      lastError: "",
      offset: 0,
      chats: new Map(),
      senders: new Map(),
      runId: 0,
    };
  }
  return globalForBot.__oryonTelegramBot;
}

function tokenPath(): string {
  return path.join(dataDir(), "telegram-bot-token.txt");
}

async function readToken(): Promise<string> {
  try {
    return decryptSecret((await readFile(tokenPath(), "utf8")).trim());
  } catch {
    return "";
  }
}

async function writeToken(token: string): Promise<void> {
  await writeFile(tokenPath(), encryptSecret(token), {
    encoding: "utf8",
    mode: 0o600,
  });
}

async function clearToken(): Promise<void> {
  await rm(tokenPath(), { force: true }).catch(() => undefined);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callApi(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
): Promise<BotApi> {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/${method}`,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : undefined,
  );
  const body = (await response.json().catch(() => null)) as BotApi | null;
  if (!body) {
    return { ok: false, description: "Telegram no respondió." };
  }
  return body;
}

function shortError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.slice(0, 300);
}

/** ¿Hay un bot propio configurado en este PC? */
export async function hasTelegramBotToken(): Promise<boolean> {
  return Boolean(await readToken());
}

/**
 * Envía un aviso por la Bot API. El bot debe haber hablado antes con el chat
 * de destino (o estar dentro del grupo).
 */
export async function sendTelegramBotMessage(
  chatId: string,
  text: string,
): Promise<void> {
  const token = await readToken();
  if (!token) throw new Error("No hay un bot de Telegram configurado.");
  const target = chatId.trim();
  if (!target) throw new Error("Falta el chat de destino de Telegram.");

  const result = await callApi(token, "sendMessage", {
    chat_id: target,
    text,
    disable_web_page_preview: true,
  });
  if (!result.ok) {
    throw new Error(result.description || "Telegram rechazó el mensaje.");
  }
}

async function saveBotAccount(
  userId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await prisma.telegramAccount.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

function registerChat(message: {
  chatId: string;
  chatTitle: string;
  chatType: string;
}): void {
  const state = botState();
  state.chats.set(message.chatId, {
    id: message.chatId,
    title: message.chatTitle,
    type: message.chatType,
  });
}

function registerSender(message: {
  senderId: string;
  senderName: string;
  senderUsername: string;
  chatId: string;
  chatTitle: string;
  isBot: boolean;
}): void {
  if (message.isBot) return;
  const state = botState();
  state.senders.set(`${message.chatId}:${message.senderId}`, {
    id: message.senderId,
    name: message.senderName,
    username: message.senderUsername,
    chatId: message.chatId,
    chatTitle: message.chatTitle,
  });
}

async function downloadPhoto(
  token: string,
  fileId: string,
): Promise<Buffer | null> {
  try {
    const info = await callApi(token, "getFile", { file_id: fileId });
    if (!info.ok) return null;
    const filePath = (info.result as { file_path?: string } | undefined)
      ?.file_path;
    if (!filePath) return null;
    const response = await fetch(
      `https://api.telegram.org/file/bot${token}/${filePath}`,
    );
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

async function handleUpdate(
  userId: string,
  token: string,
  update: unknown,
): Promise<void> {
  const message = parseBotUpdate(update);
  if (!message) return;

  const state = botState();
  // El propio bot no debe volver a leer sus mensajes.
  if (message.senderId === state.botId) return;

  registerChat(message);
  registerSender(message);

  let image: Buffer | null = null;
  if (message.photoFileId) {
    image = await downloadPhoto(token, message.photoFileId);
  }

  try {
    await ingestSignal({
      userId,
      chatId: message.chatId,
      chatTitle: message.chatTitle,
      chatUsername: "",
      messageId: message.messageId,
      senderId: message.senderId,
      senderName: message.senderName || message.chatTitle,
      text: message.text,
      image,
    });
  } catch (error) {
    console.error("[telegram] error al procesar un mensaje del bot:", error);
  }
}

async function pollLoop(userId: string, runId: number): Promise<void> {
  const state = botState();

  while (state.active && state.runId === runId) {
    const token = state.token;
    if (!token) break;

    try {
      const response = await callApi(token, "getUpdates", {
        offset: state.offset,
        timeout: 25,
        allowed_updates: [
          "message",
          "edited_message",
          "channel_post",
          "edited_channel_post",
        ],
      });

      if (!response.ok) {
        state.lastError = response.description ?? "Error de Telegram.";
        await saveBotAccount(userId, { lastError: state.lastError });
        if (/unauthorized|invalid token/i.test(state.lastError)) {
          state.active = false;
          break;
        }
        await sleep(3000);
        continue;
      }

      const updates = Array.isArray(response.result)
        ? (response.result as Array<{ update_id?: number }>)
        : [];

      for (const update of updates) {
        if (typeof update.update_id === "number") {
          state.offset = update.update_id + 1;
        }
        await handleUpdate(userId, token, update);
      }

      if (updates.length > 0) {
        state.lastError = "";
        await saveBotAccount(userId, {
          botOffset: state.offset,
          lastError: "",
          lastSeenAt: new Date(),
        });
      }
    } catch (error) {
      state.lastError = shortError(error);
      await saveBotAccount(userId, { lastError: state.lastError }).catch(
        () => undefined,
      );
      await sleep(3000);
    }
  }
}

function startPolling(userId: string): void {
  const state = botState();
  if (state.active) return;
  state.active = true;
  const runId = ++state.runId;
  state.loop = pollLoop(userId, runId).finally(() => {
    if (state.runId === runId) state.loop = undefined;
  });
}

async function stopPolling(): Promise<void> {
  const state = botState();
  state.active = false;
  // Invalida la tanda en curso: aunque su getUpdates responda tarde, ya no
  // vuelve a pedir mensajes ni compite con una conexión nueva.
  state.runId += 1;
  // La petición getUpdates puede tardar hasta 25 s; no bloqueamos el cierre.
  if (state.loop) {
    await Promise.race([state.loop, sleep(1500)]);
  }
  state.loop = undefined;
}

export interface ConnectResult {
  ok: boolean;
  error?: string;
  bot?: {
    username: string;
    canReadAll: boolean;
  };
}

/** Pide el token a @BotFather y empieza a leer. */
export async function connectTelegramBot(input: {
  userId: string;
  token: string;
}): Promise<ConnectResult> {
  const token = input.token.trim();
  if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) {
    return {
      ok: false,
      error: "Ese token no tiene el formato que da @BotFather.",
    };
  }

  let me: { id?: number; username?: string; can_read_all_group_messages?: boolean };
  try {
    const response = await callApi(token, "getMe");
    if (!response.ok || !response.result) {
      return {
        ok: false,
        error:
          response.description ??
          "Telegram no acepta ese token. Copia el de @BotFather otra vez.",
      };
    }
    me = response.result as typeof me;
  } catch (error) {
    return { ok: false, error: shortError(error) };
  }

  await ensureTelegramSchema();
  await writeToken(token);

  const state = botState();
  await stopPolling();
  state.token = token;
  state.botId = String(me.id ?? "");
  state.username = me.username ?? "";
  state.canReadAll = me.can_read_all_group_messages === true;
  state.lastError = "";
  state.offset = 0;
  state.chats.clear();
  state.senders.clear();

  // La cuenta personal no se pausa: sigue leyendo los canales privados donde
  // ya está (así el bot no necesita ser administrador). Si estaba parada, se
  // retoma aquí; `resumeTelegram` no abre un segundo cliente si ya lo está.
  await resumeTelegram().catch(() => undefined);

  const account = await prisma.telegramAccount.findUnique({
    where: { userId: input.userId },
    select: { botId: true, botOffset: true },
  });
  // Un bot distinto tiene su propia numeración de updates: no se hereda.
  state.offset =
    account && account.botId === state.botId ? account.botOffset ?? 0 : 0;

  await saveBotAccount(input.userId, {
    status: "connected",
    mode: "bot",
    username: state.username,
    botId: state.botId,
    botUsername: state.username,
    botReadsAll: state.canReadAll,
    botOffset: state.offset,
    lastError: "",
    lastSeenAt: new Date(),
  });

  startPolling(input.userId);
  console.log(
    `[telegram] bot @${state.username} escuchando${state.canReadAll ? "" : " (solo mensajes directos y canales)"}`,
  );

  return {
    ok: true,
    bot: { username: state.username, canReadAll: state.canReadAll },
  };
}

/** Desconecta el bot. `resumeUser` solo se usa en un cambio explícito de modo. */
export async function disconnectTelegramBot(
  userId: string,
  options: { resumeUser?: boolean } = {},
): Promise<void> {
  const resumeUser = options.resumeUser === true;
  await stopPolling();
  await clearToken();

  const state = botState();
  state.token = "";
  state.botId = "";
  state.username = "";
  state.canReadAll = false;
  state.lastError = "";
  state.offset = 0;
  state.chats.clear();
  state.senders.clear();

  await saveBotAccount(userId, {
    status: "disconnected",
    mode: "user",
    username: "",
    botId: "",
    botUsername: "",
    botReadsAll: false,
    botOffset: 0,
    lastError: "",
  }).catch(() => undefined);

  if (resumeUser) {
    await resumeTelegram().catch(() => undefined);
  }
}

/** Al arrancar, retoma el bot si había token guardado. */
export async function resumeTelegramBot(): Promise<void> {
  await ensureTelegramSchema();

  const token = await readToken();
  if (!token) return;

  // El modo de la fila puede ser «user» si la cuenta personal se conectó
  // después; el bot se reconoce por su id guardado y por el token en disco.
  const account = await prisma.telegramAccount.findFirst({
    where: { botId: { not: "" } },
    orderBy: { updatedAt: "desc" },
  });
  if (!account) return;

  const state = botState();
  state.token = token;
  state.botId = account.botId;
  state.username = account.botUsername || account.username;
  state.canReadAll = account.botReadsAll;
  state.offset = account.botOffset ?? 0;
  state.chats.clear();
  state.senders.clear();

  startPolling(account.userId);
  console.log(`[telegram] bot @${state.username} retomado`);
}

export function telegramBotStatus(): {
  active: boolean;
  username: string;
  canReadAll: boolean;
  lastError: string;
  chats: BotChat[];
  senders: BotSender[];
} {
  const state = botState();
  return {
    active: state.active,
    username: state.username,
    canReadAll: state.canReadAll,
    lastError: state.lastError,
    chats: [...state.chats.values()],
    senders: [...state.senders.values()],
  };
}

/** ¿Hay un bot conectado en este proceso? Lo usa el panel y la lista blanca. */
export function telegramBotActive(): boolean {
  return botState().active;
}
