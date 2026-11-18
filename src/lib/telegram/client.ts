import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TelegramClient } from "telegram";
import { prisma } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import { dataDir } from "@/lib/runner/device";
import { ingestSignal } from "@/lib/telegram/ingest";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import { normalizeChannelRef } from "@/lib/telegram/channel-ref";

/**
 * Cuenta de Telegram del cliente (userbot).
 *
 * La sesión se guarda en la carpeta de datos del PC, nunca en la base central.
 * El cliente vive en memoria mientras el servidor local está arrancado; si se
 * reinicia, `resumeTelegram` lo vuelve a conectar con la sesión guardada.
 */
interface PendingLogin {
  client: TelegramClient;
  apiId: number;
  apiHash: string;
  phone: string;
  phoneCodeHash: string;
  userId: string;
}

interface TelegramState {
  client?: TelegramClient;
  username: string;
  connectedUserId?: string;
  pending?: PendingLogin;
  /** Temporizador que revisa los canales públicos en segundo plano. */
  channelTimer?: ReturnType<typeof setTimeout>;
  channelPolling?: boolean;
  /** Recupera periódicamente lo que el aviso en vivo pudiera perder. */
  syncTimer?: ReturnType<typeof setTimeout>;
}

const globalForTelegram = globalThis as unknown as {
  __oryonTelegram?: TelegramState;
};
const state: TelegramState =
  globalForTelegram.__oryonTelegram ??
  (globalForTelegram.__oryonTelegram = { username: "" });

function sessionPath(): string {
  return path.join(dataDir(), "telegram-session.txt");
}

async function readSession(): Promise<string> {
  try {
    return decryptSecret((await readFile(sessionPath(), "utf8")).trim());
  } catch {
    return "";
  }
}

async function writeSession(session: string): Promise<void> {
  await mkdir(dataDir(), { recursive: true });
  await writeFile(sessionPath(), encryptSecret(session), {
    encoding: "utf8",
    mode: 0o600,
  });
}

async function clearSession(): Promise<void> {
  await rm(sessionPath(), { force: true }).catch(() => undefined);
}

async function createClient(
  session: string,
  apiId: number,
  apiHash: string,
): Promise<TelegramClient> {
  // `sessions` sale del mismo paquete que el cliente: si se importa por
  // separado, GramJS no reconoce la sesión ("Only StringSession...").
  const { TelegramClient: Client, sessions } = await import("telegram");

  return new Client(new sessions.StringSession(session), apiId, apiHash, {
    connectionRetries: 3,
    autoReconnect: true,
  });
}

async function saveAccount(
  userId: string,
  data: {
    status: string;
    username?: string;
    lastError?: string;
    apiId?: number;
    apiHash?: string;
    phone?: string;
    mode?: string;
    botId?: string;
    botUsername?: string;
    botReadsAll?: boolean;
    botOffset?: number;
  }
): Promise<void> {
  if (!userId) return;

  const payload = {
    status: data.status,
    username: data.username ?? "",
    lastError: data.lastError ?? "",
    lastSeenAt: new Date(),
    ...(data.apiId !== undefined ? { apiId: data.apiId } : {}),
    ...(data.apiHash !== undefined
      ? { apiHash: encryptSecret(data.apiHash) }
      : {}),
    ...(data.phone !== undefined ? { phone: data.phone } : {}),
    ...(data.mode !== undefined ? { mode: data.mode } : {}),
    ...(data.botId !== undefined ? { botId: data.botId } : {}),
    ...(data.botUsername !== undefined ? { botUsername: data.botUsername } : {}),
    ...(data.botReadsAll !== undefined ? { botReadsAll: data.botReadsAll } : {}),
    ...(data.botOffset !== undefined ? { botOffset: data.botOffset } : {}),
  };

  await prisma.telegramAccount.upsert({
    where: { userId },
    create: { userId, ...payload },
    update: payload,
  });
}

export function telegramAvailable(): boolean {
  // GramJS mantiene el cliente y la sesión en el proceso y en disco. En Vercel
  // eso no es compartido ni persistente: la conexión se hace en la app.
  return (
    process.env.ORYON_DESKTOP_AUTOLOGIN === "true" ||
    process.env.NODE_ENV === "test"
  );
}

export function telegramConnected(): boolean {
  return Boolean(state.client && state.client.connected);
}

/**
 * Envía un aviso desde la cuenta personal. Sin destino se usa «Mensajes
 * guardados» (`me`), que es el sitio menos intrusivo.
 */
export async function sendTelegramAccountMessage(
  target: string,
  text: string,
): Promise<void> {
  if (!state.client || !state.client.connected) {
    throw new Error("La cuenta personal de Telegram no está conectada.");
  }
  await state.client.sendMessage(target.trim() || "me", { message: text });
}

/** Hay sesión personal guardada, aunque el cliente aún no esté conectado. */
export async function telegramAccountAvailable(): Promise<boolean> {
  return Boolean(state.client?.connected) || (await hasTelegramSession());
}

/** ¿Hay una sesión personal guardada en este PC? */
export async function hasTelegramSession(): Promise<boolean> {
  return Boolean(await readSession());
}

function passwordNeeded(error: unknown): boolean {
  const candidate = error as { errorMessage?: string; message?: string };
  const text = `${candidate?.errorMessage ?? ""} ${candidate?.message ?? ""}`;
  return /SESSION_PASSWORD_NEEDED|password needed/i.test(text);
}

function describeError(error: unknown): string {
  const candidate = error as { errorMessage?: string; message?: string };
  return (candidate?.errorMessage ?? candidate?.message ?? "Error de Telegram.")
    .toString()
    .slice(0, 300);
}

/** Paso 1: api_id, api_hash y teléfono → Telegram manda el código. */
export async function startLogin(input: {
  apiId: number;
  apiHash: string;
  phone: string;
  userId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!telegramAvailable()) {
    return { ok: false, error: "La conexión se hace en la app de escritorio." };
  }
  await ensureTelegramSchema();

  try {
    if (state.client) {
      await state.client.disconnect().catch(() => undefined);
      state.client = undefined;
    }
    const client = await createClient("", input.apiId, input.apiHash);
    await client.connect();
    const { phoneCodeHash } = await client.sendCode(
      { apiId: input.apiId, apiHash: input.apiHash },
      input.phone,
    );

    state.pending = {
      client,
      apiId: input.apiId,
      apiHash: input.apiHash,
      phone: input.phone,
      phoneCodeHash,
      userId: input.userId,
    };
    await saveAccount(input.userId, {
      status: "code",
      mode: "user",
      apiId: input.apiId,
      apiHash: input.apiHash,
      phone: input.phone,
    });
    return { ok: true };
  } catch (error) {
    await saveAccount(input.userId, { status: "error", lastError: describeError(error) });
    return { ok: false, error: describeError(error) };
  }
}

async function finishLogin(client: TelegramClient): Promise<void> {
  const session = client.session.save() as unknown as string;
  await writeSession(session);

  const me = await client.getMe();
  const username =
    (me as { username?: string } | undefined)?.username ??
    (me as { firstName?: string } | undefined)?.firstName ??
    "";

  state.client = client;
  state.username = username;

  const pendingUserId = state.pending?.userId;
  state.pending = undefined;

  if (pendingUserId) {
    state.connectedUserId = pendingUserId;
    await saveAccount(pendingUserId, {
      status: "connected",
      username,
      mode: "user",
      lastError: "",
    });
  }
  await attachListener(client);
  startChannelPoller();
  startSyncPoller();
}

/** Paso 2: código recibido. Puede pedir la contraseña de 2FA. */
export async function submitCode(
  code: string,
): Promise<{ ok: true; needPassword: boolean } | { ok: false; error: string }> {
  const pending = state.pending;
  if (!pending) {
    return { ok: false, error: "Empieza otra vez: pide un código nuevo." };
  }

  try {
    const { Api } = await import("telegram");
    await pending.client.invoke(
      new Api.auth.SignIn({
        phoneNumber: pending.phone,
        phoneCodeHash: pending.phoneCodeHash,
        phoneCode: code.trim(),
      }),
    );
    await finishLogin(pending.client);
    return { ok: true, needPassword: false };
  } catch (error) {
    if (passwordNeeded(error)) {
      if (pending.userId) await saveAccount(pending.userId, { status: "password" });
      return { ok: true, needPassword: true };
    }
    if (pending.userId) await saveAccount(pending.userId, { status: "error", lastError: describeError(error) });
    return { ok: false, error: describeError(error) };
  }
}

/** Paso 3: contraseña de verificación en dos pasos. */
export async function submitPassword(
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const pending = state.pending;
  if (!pending) {
    return { ok: false, error: "Empieza otra vez: pide un código nuevo." };
  }

  try {
    await pending.client.signInWithPassword(
      { apiId: pending.apiId, apiHash: pending.apiHash },
      { password: async () => password, onError: () => undefined },
    );
    await finishLogin(pending.client);
    return { ok: true };
  } catch (error) {
    if (pending.userId) await saveAccount(pending.userId, { status: "error", lastError: describeError(error) });
    return { ok: false, error: describeError(error) };
  }
}

export async function logoutTelegram(userId?: string): Promise<void> {
  await ensureTelegramSchema();
  stopChannelPoller();
  stopSyncPoller();
  if (state.client) {
    await state.client.disconnect().catch(() => undefined);
  }
  state.client = undefined;
  state.username = "";
  state.connectedUserId = undefined;
  state.pending = undefined;
  await clearSession();
  if (userId) {
    await saveAccount(userId, {
      status: "disconnected",
      username: "",
      lastError: "",
      mode: "user",
      botId: "",
      botUsername: "",
      botReadsAll: false,
      botOffset: 0,
    });
  }
}

/** Corta la sesión personal sin borrarla (al cambiar al modo bot). */
export async function pauseTelegramUserbot(): Promise<void> {
  stopChannelPoller();
  stopSyncPoller();
  if (state.client) {
    await state.client.disconnect().catch(() => undefined);
  }
  state.client = undefined;
  state.pending = undefined;
}

/** Vuelve a conectar al arrancar si ya había una sesión guardada. */
export async function resumeTelegram(): Promise<void> {
  if (!telegramAvailable()) return;
  await ensureTelegramSchema();

  // Ya está escuchando: no se abre un segundo cliente con la misma sesión.
  if (state.client) {
    if (state.client.connected) return;
    await state.client.disconnect().catch(() => undefined);
    state.client = undefined;
  }

  // La sesión guardada es la que manda: el estado de la fila lo comparten el
  // bot y la cuenta personal, así que desconectar el bot no debe impedir que
  // se retome la cuenta. Si se cerró la cuenta, el archivo de sesión ya no está.
  const account = await prisma.telegramAccount.findFirst({
    where: { apiId: { gt: 0 } },
    orderBy: { updatedAt: "desc" },
  });
  if (!account || account.apiId <= 0 || !account.apiHash) return;
  const apiHash = decryptSecret(account.apiHash);
  if (!apiHash) return;

  const session = await readSession();
  if (!session) return;

  try {
    const client = await createClient(session, account.apiId, apiHash);
    await client.connect();
    const me = await client.getMe();
    if (!me) {
      await saveAccount(account.userId, { status: "error", lastError: "La sesión ya no es válida." });
      return;
    }
    state.client = client;
    state.username = (me as { username?: string }).username ?? "";
    state.connectedUserId = account.userId;
    await attachListener(client);
    startChannelPoller();
    startSyncPoller();
    await saveAccount(account.userId, { status: "connected", username: state.username });
  } catch (error) {
    await saveAccount(account.userId, { status: "error", lastError: describeError(error) });
  }
}

/**
 * Un update de Telegram tal y como llega del cliente.
 *
 * No se usan las clases de `telegram/events` para reconocerlos: en el build de
 * escritorio Turbopack empaqueta una copia de GramJS distinta de la que usa el
 * cliente, y sus `instanceof` nunca coinciden. Comparando `className` (texto)
 * el reconocimiento funciona con cualquier copia.
 */
interface RawPeer {
  className?: string;
  userId?: unknown;
  chatId?: unknown;
  channelId?: unknown;
}

interface RawMessage {
  id?: number;
  message?: string;
  out?: boolean;
  post?: boolean;
  peerId?: RawPeer;
  fromId?: RawPeer | null;
  media?: { className?: string } | null;
}

interface RawUpdate {
  className?: string;
  message?: RawMessage | string;
  id?: number;
  out?: boolean;
  userId?: unknown;
  chatId?: unknown;
  fromId?: unknown;
  _entities?: Map<string, unknown>;
}

interface MessageEvent {
  messageId: string;
  text: string;
  out: boolean;
  hasPhoto: boolean;
  chatPeer?: RawPeer;
  senderPeer?: RawPeer;
  rawMessage?: RawMessage;
  entities: Map<string, unknown>;
}

interface TelegramEntity {
  id?: unknown;
  firstName?: string;
  lastName?: string;
  username?: string;
  title?: string;
  bot?: boolean;
  /** Los supergrupos son `Channel` con `megagroup = true`. */
  megagroup?: boolean;
}

/** Mismo formato de id que usa GramJS: 123, -123 y -100123. */
function peerId(peer?: RawPeer): string {
  if (!peer) return "";
  if (peer.className === "PeerUser") {
    return peer.userId === undefined ? "" : String(peer.userId);
  }
  if (peer.className === "PeerChat") {
    return peer.chatId === undefined ? "" : `-${String(peer.chatId)}`;
  }
  if (peer.className === "PeerChannel") {
    return peer.channelId === undefined ? "" : `-100${String(peer.channelId)}`;
  }
  return "";
}

async function resolveEntity(
  client: TelegramClient,
  entities: Map<string, unknown> | undefined,
  peer?: RawPeer,
): Promise<TelegramEntity | null> {
  if (!peer) return null;

  const id = peerId(peer);
  const cached = id ? entities?.get(id) : undefined;
  if (cached) return cached as TelegramEntity;

  try {
    return (await client.getEntity(peer as never)) as TelegramEntity;
  } catch {
    return null;
  }
}

/**
 * ¿Se puede leer todo lo que se publique en este chat?
 *
 * Los canales y grupos donde la cuenta ya es miembro se leen por defecto: el
 * usuario está dentro y no hace falta ninguna invitación. Si en el panel se
 * silencia un chat, su fila guardada manda y se deja de leer.
 *
 * Los mensajes privados de una persona no entran por aquí: siguen necesitando
 * la lista blanca de remitentes.
 */
async function chatTrusted(
  userId: string,
  chatId: string,
  peer: RawPeer | undefined,
): Promise<boolean> {
  const isGroupOrChannel =
    peer?.className === "PeerChannel" || peer?.className === "PeerChat";
  if (!isGroupOrChannel || !chatId) return false;

  try {
    const saved = await prisma.telegramChat.findUnique({
      where: { userId_chatId: { userId, chatId } },
      select: { enabled: true },
    });
    if (saved) return saved.enabled;
  } catch {
    // La tabla aún no existe en una instalación recién migrada.
  }

  return true;
}

async function attachListener(client: TelegramClient): Promise<void> {
  // El cliente y `Api` salen del mismo paquete externo: así los peers que se
  // construyen aquí son válidos para `getEntity`.
  const { Api } = await import("telegram");
  const me = (await client.getMe().catch(() => null)) as { id?: unknown } | null;
  const selfPeer =
    me?.id !== undefined
      ? new Api.PeerUser({ userId: me.id as never })
      : undefined;

  function fullMessage(
    message: RawMessage,
    entities: Map<string, unknown>,
  ): MessageEvent {
    return {
      messageId: message.id !== undefined ? String(message.id) : "",
      text: typeof message.message === "string" ? message.message : "",
      out: Boolean(message.out),
      hasPhoto: message.media?.className === "MessageMediaPhoto",
      chatPeer: message.peerId,
      // En un canal el remitente es el propio canal; en un chat privado es la
      // otra persona (Telegram no siempre rellena `fromId`).
      senderPeer:
        message.fromId ??
        (message.post || message.peerId?.className === "PeerUser"
          ? message.peerId
          : undefined),
      rawMessage: message,
      entities,
    };
  }

  /**
   * Constructor de eventos propio. Se registra tal cual porque GramJS solo
   * necesita `build`/`filter`/`resolved`; así no importa de qué copia venga.
   */
  const builder = {
    resolved: true,
    async resolve() {
      // Sin chats que resolver: no hay nada que preparar.
    },
    build(update: RawUpdate): MessageEvent | undefined {
      const entities = update._entities ?? new Map<string, unknown>();

      switch (update.className) {
        case "UpdateNewMessage":
        case "UpdateNewChannelMessage": {
          const message = update.message;
          if (!message || typeof message === "string") return undefined;
          if (message.id === undefined) return undefined;
          return fullMessage(message, entities);
        }
        case "UpdateShortMessage": {
          const peer = new Api.PeerUser({ userId: update.userId as never });
          return {
            messageId: String(update.id ?? ""),
            text: typeof update.message === "string" ? update.message : "",
            out: Boolean(update.out),
            hasPhoto: false,
            chatPeer: peer,
            senderPeer: update.out ? (selfPeer ?? peer) : peer,
            entities,
          };
        }
        case "UpdateShortChatMessage": {
          const chat = new Api.PeerChat({ chatId: update.chatId as never });
          const sender = new Api.PeerUser({
            userId: (update.out ? (me?.id ?? update.fromId) : update.fromId) as never,
          });
          return {
            messageId: String(update.id ?? ""),
            text: typeof update.message === "string" ? update.message : "",
            out: Boolean(update.out),
            hasPhoto: false,
            chatPeer: chat,
            senderPeer: sender,
            entities,
          };
        }
        default:
          return undefined;
      }
    },
    filter(event: MessageEvent | undefined) {
      return event;
    },
  };

  const handler = async (event: MessageEvent): Promise<void> => {
    if (!event?.messageId) return;
    // ⚠️ FILTRO message.out DESACTIVADO: procesa TODOS los mensajes (incluidos los tuyos)

    try {
      const chat = await resolveEntity(client, event.entities, event.chatPeer);
      const sender = await resolveEntity(client, event.entities, event.senderPeer);

      const chatId = peerId(event.chatPeer);
      const chatTitle = chat?.title ?? chat?.username ?? "";
      const chatUsername = chat?.username ?? "";
      const senderName =
        [sender?.firstName, sender?.lastName].filter(Boolean).join(" ") ||
        sender?.title ||
        sender?.username ||
        "";
      const senderId = peerId(event.senderPeer);
      const isBot = sender?.bot === true;
      const text = event.text;
      const hasPhoto = event.hasPhoto;

      const userId = state.connectedUserId;
      if (!userId) return;

      // Los canales y grupos privados donde ya estás se leen directamente por
      // la sesión personal: no hace falta bot, invitación ni leer el aviso de
      // Windows, y llega el mensaje completo.
      const trusted = await chatTrusted(userId, chatId, event.chatPeer);

      console.log("[telegram] Mensaje recibido", {
        isBot,
        trusted,
        hasText: Boolean(text),
        hasPhoto,
      });

      if (!text && !hasPhoto) return;

      let image: Buffer | null = null;
      if (hasPhoto && event.rawMessage) {
        try {
          const media = await client.downloadMedia(event.rawMessage as never, {});
          image = Buffer.isBuffer(media) ? media : null;
        } catch {
          image = null;
        }
      }

      await ingestSignal({
        userId,
        chatId,
        chatTitle,
        chatUsername,
        messageId: event.messageId,
        senderId,
        senderName,
        text,
        image,
        trusted,
      });

      await saveAccount(userId, { status: "connected", username: state.username });
    } catch (error) {
      console.error("[telegram] error al procesar un mensaje:", error);
    }
  };

  client.addEventHandler(handler as never, builder as never);

  // Los mensajes privados llegan como `UpdateShortMessage`, sin la lista de
  // usuarios: para resolver el nombre del remitente hace falta tener su entidad
  // en caché. Cargar los chats recientes la rellena al arrancar.
  void client.getDialogs({ limit: 150 }).catch(() => undefined);

  console.log("[telegram] escuchando mensajes (incluye bots y canales)");
}

/** Resuelve un @usuario para guardar su id real en la lista blanca. */
export async function resolveSender(
  username: string,
): Promise<{ id: string; name: string; username: string } | null> {
  if (!state.client) return null;
  const clean = username.replace(/^@/, "").trim();
  if (!clean) return null;

  try {
    const entity = await state.client.getEntity(`@${clean}`);
    const user = entity as unknown as {
      id?: unknown;
      firstName?: string;
      lastName?: string;
      username?: string;
      title?: string;
    };
    return {
      id: user.id !== undefined ? String(user.id) : "",
      name:
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        user.title ||
        "",
      username: user.username ?? clean,
    };
  } catch {
    return null;
  }
}

export async function telegramStatus(): Promise<{
  connected: boolean;
  username: string;
}> {
  return { connected: telegramConnected(), username: state.username };
}

/* ------------------------------------------------------------------ *
 * Grupos y canales privados donde ya estás
 *
 * No se leen «desde fuera»: la cuenta personal ya es miembro, así que recibe
 * cada mensaje por la sesión normal. Aquí solo se decide en qué chats se lee
 * todo (canales privados por defecto; grupos a mano).
 * ------------------------------------------------------------------ */

export interface JoinedChat {
  chatId: string;
  title: string;
  /** canal = canal de difusión privado; grupo = grupo o supergrupo. */
  kind: "canal" | "grupo";
  username: string;
  enabled: boolean;
}

interface DialogEntity {
  className?: string;
  id?: unknown;
  title?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  megagroup?: boolean;
}

function dialogChatId(entity: DialogEntity): string {
  if (entity.id === undefined || entity.id === null) return "";
  if (entity.className === "Channel") return `-100${String(entity.id)}`;
  if (entity.className === "Chat") return `-${String(entity.id)}`;
  return "";
}

/** Lista los grupos y canales de la cuenta, con su estado de lectura. */
export async function listJoinedChats(userId: string): Promise<JoinedChat[]> {
  const client = state.client;
  if (!client || !client.connected) {
    throw new Error("Conecta tu cuenta personal para ver tus grupos y canales.");
  }

  await ensureTelegramSchema();

  const dialogs = (await client.getDialogs({ limit: 200 })) as unknown as Array<{
    title?: string;
    entity?: DialogEntity;
  }>;

  const saved = await prisma.telegramChat.findMany({ where: { userId } });
  const byId = new Map(saved.map((row) => [row.chatId, row]));

  const chats: JoinedChat[] = [];
  for (const dialog of dialogs) {
    const entity = dialog.entity;
    if (!entity) continue;
    if (entity.className !== "Channel" && entity.className !== "Chat") continue;

    const chatId = dialogChatId(entity);
    if (!chatId) continue;

    const kind: "canal" | "grupo" =
      entity.className === "Channel" && !entity.megagroup ? "canal" : "grupo";
    const row = byId.get(chatId);

    chats.push({
      chatId,
      title:
        dialog.title ||
        entity.title ||
        [entity.firstName, entity.lastName].filter(Boolean).join(" ") ||
        chatId,
      kind,
      username: entity.username ?? "",
      // Sin fila guardada, todos los canales y grupos se leen solos. Silenciar
      // uno crea la fila con enabled=false.
      enabled: row ? row.enabled : true,
    });
  }

  chats.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "canal" ? -1 : 1;
    return a.title.localeCompare(b.title, "es");
  });

  return chats;
}

/** Activa o silencia la lectura de un grupo o canal concreto. */
export async function setJoinedChatEnabled(
  userId: string,
  input: {
    chatId: string;
    title?: string;
    kind?: string;
    username?: string;
    enabled: boolean;
  },
): Promise<JoinedChat | null> {
  await ensureTelegramSchema();

  const chatId = input.chatId.trim();
  if (!/^-\d+$/.test(chatId)) return null;

  const data = {
    title: (input.title ?? "").slice(0, 120),
    kind: input.kind === "grupo" ? "grupo" : "canal",
    username: (input.username ?? "").slice(0, 120),
    enabled: Boolean(input.enabled),
  };

  const saved = await prisma.telegramChat.upsert({
    where: { userId_chatId: { userId, chatId } },
    create: { userId, chatId, ...data },
    update: data,
  });

  return {
    chatId: saved.chatId,
    title: saved.title,
    kind: saved.kind === "grupo" ? "grupo" : "canal",
    username: saved.username,
    enabled: saved.enabled,
  };
}

export interface SyncResult {
  chat: string;
  read: number;
  saved: number;
}

/**
 * Lee los últimos mensajes de cada chat activado.
 *
 * Sirve para estrenar la bandeja sin esperar a la siguiente señal y para
 * recuperar lo publicado mientras la app estaba cerrada. El índice único de
 * `Signal` evita duplicados, así que se puede pulsar las veces que haga falta.
 */
export async function syncJoinedChats(
  userId: string,
): Promise<SyncResult[]> {
  const client = state.client;
  if (!client || !client.connected) {
    throw new Error("Conecta tu cuenta personal para leer tus chats.");
  }

  const chats = (await listJoinedChats(userId)).filter((chat) => chat.enabled);
  const results: SyncResult[] = [];

  for (const chat of chats) {
    const messages = (await client.getMessages(chat.chatId, {
      limit: 20,
    })) as unknown as ChannelMessage[];

    let saved = 0;

    for (const message of messages.slice().reverse()) {
      const id = message.id ?? 0;
      if (!id || message.action) continue;

      const text = typeof message.message === "string" ? message.message : "";
      const hasPhoto = message.media?.className === "MessageMediaPhoto";
      if (!text && !hasPhoto) continue;

      const messageId = String(id);
      const existing = await prisma.signal
        .findUnique({
          where: {
            userId_chatId_messageId: { userId, chatId: chat.chatId, messageId },
          },
          select: { id: true },
        })
        .catch(() => null);
      if (existing) continue;

      let image: Buffer | null = null;
      if (hasPhoto) {
        try {
          const media = await client.downloadMedia(message as never, {});
          image = Buffer.isBuffer(media) ? media : null;
        } catch {
          image = null;
        }
      }

      try {
        await ingestSignal({
          userId,
          chatId: chat.chatId,
          chatTitle: chat.title,
          chatUsername: chat.username,
          messageId,
          senderId: chat.chatId,
          senderName: chat.title,
          text,
          image,
          trusted: true,
        });
        saved += 1;
      } catch (error) {
        console.error(
          `[telegram] error al recuperar un mensaje de ${chat.title}:`,
          error,
        );
      }
    }

    results.push({ chat: chat.title, read: messages.length, saved });
  }

  return results;
}

/**
 * Red de seguridad del aviso en vivo.
 *
 * Si una actualización se pierde (corte de red, suspensión del PC o reconexión
 * de Telegram), este repaso vuelve a leer los últimos mensajes de los chats
 * activos. `ingestSignal` descarta lo que ya estaba, así que no duplica nada.
 */
const SYNC_POLL_MS = 120_000;

function stopSyncPoller(): void {
  if (state.syncTimer) clearTimeout(state.syncTimer);
  state.syncTimer = undefined;
}

function startSyncPoller(delay = SYNC_POLL_MS): void {
  if (state.syncTimer) return;
  if (!state.client || !state.connectedUserId) return;

  const userId = state.connectedUserId;
  state.syncTimer = setTimeout(() => {
    state.syncTimer = undefined;
    void pollSync(userId);
  }, delay);
}

async function pollSync(userId: string): Promise<void> {
  const client = state.client;
  if (!client || !client.connected || state.connectedUserId !== userId) return;

  try {
    await syncJoinedChats(userId);
  } catch (error) {
    console.warn(
      "[telegram] no se pudieron recuperar los mensajes:",
      describeError(error),
    );
  } finally {
    if (state.client === client && state.connectedUserId === userId) {
      startSyncPoller();
    }
  }
}

/* ------------------------------------------------------------------ *
 * Canales públicos leídos «desde fuera»
 *
 * El historial de un canal público se puede pedir con la cuenta personal sin
 * entrar al canal y sin añadir un bot. Se revisa cada pocos segundos y solo se
 * pasan por el filtro los mensajes posteriores al último leído.
 * ------------------------------------------------------------------ */

const CHANNEL_POLL_MS = 20_000;

interface ChannelEntity {
  className?: string;
  id?: unknown;
  title?: string;
  username?: string;
}

interface ChannelMessage extends RawMessage {
  date?: number;
  action?: unknown;
}

export interface ExternalChannel {
  id: string;
  ref: string;
  chatId: string;
  title: string;
  username: string;
  lastMessageId: number;
  lastCheckedAt: Date | null;
  lastError: string;
  enabled: boolean;
}

function channelChatId(entity: ChannelEntity): string {
  if (entity.id === undefined || entity.id === null) return "";
  return `-100${String(entity.id)}`;
}

function channelErrorText(error: unknown): string {
  const raw = describeError(error);
  const text = raw.toUpperCase();

  if (text.includes("CHANNEL_PRIVATE") || text.includes("CHANNEL_INVALID")) {
    return "Telegram no deja leer ese canal desde fuera. Abre el canal en tu app y pulsa «Unirme» (solo suscribirte, sin ser admin); luego espera un minuto.";
  }
  if (text.includes("USERNAME_NOT_OCCUPIED") || text.includes("USERNAME_INVALID")) {
    return "Ese @usuario no existe o ya no es un canal público.";
  }
  if (text.includes("FLOOD")) {
    return "Telegram pide esperar un poco antes de volver a consultar este canal.";
  }
  return raw;
}

async function resolveChannelEntity(
  client: TelegramClient,
  ref: string,
): Promise<ChannelEntity> {
  const entity = (await client.getEntity(ref)) as unknown as ChannelEntity;
  if (!entity || entity.id === undefined || entity.id === null) {
    throw new Error("No encuentro ese canal.");
  }
  if (entity.className && entity.className !== "Channel") {
    throw new Error("Eso no es un canal público. Escribe el @usuario del canal.");
  }
  return entity;
}

/**
 * Guarda un canal público y fija la marca desde la que se leerá.
 *
 * No se importa el historial antiguo: la bandeja empieza con lo que se publique
 * a partir de ahora. Así añadir un canal con años de mensajes no la llena.
 */
export async function addTelegramChannel(
  userId: string,
  input: string,
): Promise<{ ok: true; channel: ExternalChannel } | { ok: false; error: string }> {
  await ensureTelegramSchema();

  const client = state.client;
  if (!client || !client.connected || !state.connectedUserId) {
    return {
      ok: false,
      error: "Conecta tu cuenta personal para leer canales desde fuera.",
    };
  }

  const ref = normalizeChannelRef(input);
  if (!ref) {
    return {
      ok: false,
      error:
        "Escribe el @usuario del canal público (por ejemplo @canal) o su enlace t.me/canal. Los enlaces de invitación privados necesitan que entres al canal.",
    };
  }

  let entity: ChannelEntity;
  let baseline = 0;

  try {
    entity = await resolveChannelEntity(client, ref);
    // Una lectura de prueba sirve de dos cosas: comprueba que el canal se puede
    // leer desde fuera y da la marca del último mensaje para no releerlo.
    const latest = (await client.getMessages(entity as never, {
      limit: 1,
    })) as unknown as ChannelMessage[];
    const newest = latest.find((message) => typeof message?.id === "number");
    baseline = newest?.id ?? 0;
  } catch (error) {
    return { ok: false, error: channelErrorText(error) };
  }

  const chatId = channelChatId(entity);
  const title = entity.title || entity.username || ref;
  const username = entity.username || ref.replace(/^@/, "");

  const saved = await prisma.telegramChannel.upsert({
    where: { userId_ref: { userId, ref } },
    create: {
      userId,
      ref,
      chatId,
      title,
      username,
      lastMessageId: baseline,
      enabled: true,
      lastError: "",
    },
    update: {
      chatId,
      title,
      username,
      lastMessageId: baseline,
      enabled: true,
      lastError: "",
    },
  });

  kickChannelPoller();

  console.log("[telegram] canal externo añadido.");

  return {
    ok: true,
    channel: {
      id: saved.id,
      ref: saved.ref,
      chatId: saved.chatId,
      title: saved.title,
      username: saved.username,
      lastMessageId: saved.lastMessageId,
      lastCheckedAt: saved.lastCheckedAt,
      lastError: saved.lastError,
      enabled: saved.enabled,
    },
  };
}

/** Deja de leer un canal externo. */
export async function removeTelegramChannel(
  userId: string,
  id: string,
): Promise<boolean> {
  await ensureTelegramSchema();

  const channel = await prisma.telegramChannel.findFirst({
    where: { id, userId },
  });
  if (!channel) return false;

  await prisma.telegramChannel.delete({ where: { id: channel.id } });
  console.log("[telegram] canal externo eliminado.");
  return true;
}

function stopChannelPoller(): void {
  if (state.channelTimer) clearTimeout(state.channelTimer);
  state.channelTimer = undefined;
}

function startChannelPoller(delay = 3_000): void {
  if (state.channelTimer) return;
  if (!state.client || !state.connectedUserId) return;

  const userId = state.connectedUserId;
  state.channelTimer = setTimeout(() => {
    state.channelTimer = undefined;
    void pollChannels(userId);
  }, delay);
}

/** Adelanta la revisión (por ejemplo, justo después de añadir un canal). */
function kickChannelPoller(): void {
  stopChannelPoller();
  startChannelPoller(2_000);
}

async function pollChannels(userId: string): Promise<void> {
  const client = state.client;
  if (
    !client ||
    !client.connected ||
    !userId ||
    state.connectedUserId !== userId
  ) {
    return;
  }

  if (state.channelPolling) {
    startChannelPoller(CHANNEL_POLL_MS);
    return;
  }

  state.channelPolling = true;
  try {
    const channels = await prisma.telegramChannel.findMany({
      where: { userId, enabled: true },
      orderBy: { createdAt: "asc" },
    });

    for (const channel of channels) {
      if (state.client !== client || state.connectedUserId !== userId) break;
      await pollChannel(client, userId, channel);
    }
  } catch (error) {
    console.error("[telegram] error revisando canales externos:", error);
  } finally {
    state.channelPolling = false;
    if (state.client === client && state.connectedUserId === userId) {
      startChannelPoller(CHANNEL_POLL_MS);
    }
  }
}

async function pollChannel(
  client: TelegramClient,
  userId: string,
  channel: {
    id: string;
    ref: string;
    chatId: string;
    title: string;
    username: string;
    lastMessageId: number;
    createdAt: Date;
  },
): Promise<void> {
  try {
    const entity = await resolveChannelEntity(client, channel.ref);
    const chatId = channel.chatId || channelChatId(entity);
    const title = entity.title || channel.title || channel.ref;
    const username = entity.username || channel.username;

    // Se piden los mensajes nuevos por tandas; en un parón largo puede haber
    // más de cien y no queremos dejar ninguno atrás.
    const messages: ChannelMessage[] = [];
    let cursor = channel.lastMessageId;

    for (let round = 0; round < 5; round += 1) {
      const batch = (await client.getMessages(entity as never, {
        limit: 100,
        ...(cursor > 0 ? { minId: cursor } : {}),
      })) as unknown as ChannelMessage[];
      const list = batch.filter(
        (message) => typeof message?.id === "number",
      );
      if (list.length === 0) break;

      messages.push(...list);
      const highest = list.reduce(
        (max, message) => Math.max(max, message.id ?? 0),
        cursor,
      );
      if (list.length < 100 || highest <= cursor) break;
      cursor = highest;
    }

    messages.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

    // Sin marca previa solo entra lo publicado después de añadir el canal.
    const since =
      channel.lastMessageId === 0
        ? Math.floor(channel.createdAt.getTime() / 1000) - 5
        : 0;

    let newest = channel.lastMessageId;

    for (const message of messages) {
      const id = message.id ?? 0;
      if (!id) continue;
      newest = Math.max(newest, id);

      if (since > 0 && (message.date ?? 0) < since) continue;
      // Mensajes de servicio: «X se unió», cambios de foto, etc.
      if (message.action) continue;

      const text = typeof message.message === "string" ? message.message : "";
      const hasPhoto = message.media?.className === "MessageMediaPhoto";
      if (!text && !hasPhoto) continue;

      let image: Buffer | null = null;
      if (hasPhoto) {
        try {
          const media = await client.downloadMedia(message as never, {});
          image = Buffer.isBuffer(media) ? media : null;
        } catch {
          image = null;
        }
      }

      try {
        await ingestSignal({
          userId,
          chatId,
          chatTitle: title,
          chatUsername: username,
          messageId: String(id),
          senderId: chatId,
          senderName: title,
          text,
          image,
          trusted: true,
        });
      } catch (error) {
        console.error(
          `[telegram] error al guardar un mensaje de ${channel.ref}:`,
          error,
        );
      }
    }

    await prisma.telegramChannel.update({
      where: { id: channel.id },
      data: {
        chatId,
        title,
        username,
        lastMessageId: newest,
        lastCheckedAt: new Date(),
        lastError: "",
      },
    });
  } catch (error) {
    const message = channelErrorText(error);
    console.warn(`[telegram] canal ${channel.ref}: ${message}`);
    await prisma.telegramChannel
      .update({
        where: { id: channel.id },
        data: { lastCheckedAt: new Date(), lastError: message },
      })
      .catch(() => undefined);
  }
}
