import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TelegramClient } from "telegram";
import { prisma } from "@/lib/db";
import { dataDir } from "@/lib/runner/device";
import { ingestSignal } from "@/lib/telegram/ingest";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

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
}

interface TelegramState {
  client?: TelegramClient;
  username: string;
  pending?: PendingLogin;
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
    return (await readFile(sessionPath(), "utf8")).trim();
  } catch {
    return "";
  }
}

async function writeSession(session: string): Promise<void> {
  await mkdir(dataDir(), { recursive: true });
  await writeFile(sessionPath(), session, { encoding: "utf8", mode: 0o600 });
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

async function ownerUserId(): Promise<string | null> {
  const email = (process.env.ORYON_ALLOWED_EMAIL ?? "").trim().toLowerCase();
  const user = email
    ? await prisma.user.findUnique({ where: { email }, select: { id: true } })
    : await prisma.user.findFirst({
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
  return user?.id ?? null;
}

async function saveAccount(data: {
  status: string;
  username?: string;
  lastError?: string;
  apiId?: number;
  apiHash?: string;
  phone?: string;
}): Promise<void> {
  const userId = await ownerUserId();
  if (!userId) return;

  const payload = {
    status: data.status,
    username: data.username ?? "",
    lastError: data.lastError ?? "",
    lastSeenAt: new Date(),
    ...(data.apiId !== undefined ? { apiId: data.apiId } : {}),
    ...(data.apiHash !== undefined ? { apiHash: data.apiHash } : {}),
    ...(data.phone !== undefined ? { phone: data.phone } : {}),
  };

  await prisma.telegramAccount.upsert({
    where: { userId },
    create: { userId, ...payload },
    update: payload,
  });
}

export function telegramAvailable(): boolean {
  return !process.env.VERCEL;
}

export function telegramConnected(): boolean {
  return Boolean(state.client && state.client.connected);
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
    };
    await saveAccount({
      status: "code",
      apiId: input.apiId,
      apiHash: input.apiHash,
      phone: input.phone,
    });
    return { ok: true };
  } catch (error) {
    await saveAccount({ status: "error", lastError: describeError(error) });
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
  state.pending = undefined;

  await saveAccount({ status: "connected", username, lastError: "" });
  await attachListener(client);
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
      await saveAccount({ status: "password" });
      return { ok: true, needPassword: true };
    }
    await saveAccount({ status: "error", lastError: describeError(error) });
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
    await saveAccount({ status: "error", lastError: describeError(error) });
    return { ok: false, error: describeError(error) };
  }
}

export async function logoutTelegram(): Promise<void> {
  await ensureTelegramSchema();
  if (state.client) {
    await state.client.disconnect().catch(() => undefined);
  }
  state.client = undefined;
  state.username = "";
  state.pending = undefined;
  await clearSession();
  await saveAccount({ status: "disconnected", username: "", lastError: "" });
}

/** Vuelve a conectar al arrancar si ya había una sesión guardada. */
export async function resumeTelegram(): Promise<void> {
  if (!telegramAvailable()) return;
  await ensureTelegramSchema();

  const account = await prisma.telegramAccount.findFirst({
    where: { status: "connected" },
  });
  if (!account || account.apiId <= 0 || !account.apiHash) return;

  const session = await readSession();
  if (!session) return;

  try {
    const client = await createClient(session, account.apiId, account.apiHash);
    await client.connect();
    const me = await client.getMe();
    if (!me) {
      await saveAccount({ status: "error", lastError: "La sesión ya no es válida." });
      return;
    }
    state.client = client;
    state.username = (me as { username?: string }).username ?? "";
    await attachListener(client);
    await saveAccount({ status: "connected", username: state.username });
  } catch (error) {
    await saveAccount({ status: "error", lastError: describeError(error) });
  }
}

interface IncomingMessage {
  id: number;
  message?: string;
  out?: boolean;
  photo?: unknown;
  chatId?: unknown;
  getSender: () => Promise<
    | {
        id?: unknown;
        firstName?: string;
        lastName?: string;
        username?: string;
        title?: string;
        bot?: boolean;
      }
    | null
    | undefined
  >;
  getChat?: () => Promise<{ title?: string; username?: string } | null | undefined>;
}

async function attachListener(client: TelegramClient): Promise<void> {
  const { NewMessage } = await import("telegram/events");

  client.addEventHandler(async (event: { message?: IncomingMessage }) => {
    const message = event.message;
    if (!message || message.out || !message.id) return;

    try {
      const sender = await message.getSender();
      if (!sender || sender.bot) return;

      const userId = await ownerUserId();
      if (!userId) return;

      const text = typeof message.message === "string" ? message.message : "";
      const hasPhoto = Boolean(message.photo);
      if (!text && !hasPhoto) return;

      let image: Buffer | null = null;
      if (hasPhoto) {
        try {
          const media = await client.downloadMedia(message as never, {});
          image = Buffer.isBuffer(media) ? media : null;
        } catch {
          image = null;
        }
      }

      const chat = await message.getChat?.().catch(() => null);
      const senderName =
        [sender.firstName, sender.lastName].filter(Boolean).join(" ") ||
        sender.title ||
        sender.username ||
        "";

      await ingestSignal({
        userId,
        chatId: message.chatId ? String(message.chatId) : "",
        chatTitle: chat?.title ?? chat?.username ?? "",
        messageId: String(message.id),
        senderId: sender.id !== undefined ? String(sender.id) : "",
        senderName,
        text,
        image,
      });

      await saveAccount({ status: "connected", username: state.username });
    } catch (error) {
      console.error("[telegram] error al procesar un mensaje:", error);
    }
  }, new NewMessage({}));

  console.log("[telegram] escuchando mensajes");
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
