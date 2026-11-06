/**
 * Lectura de las actualizaciones de la Bot API de Telegram.
 *
 * Es una función pura (sin red ni base de datos) para poder probar la regla
 * exacta con la que se decide qué mensaje entra y cómo se identifica.
 */

export interface BotMessage {
  chatId: string;
  chatTitle: string;
  /** private | group | supergroup | channel */
  chatType: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  messageId: string;
  text: string;
  /** file_id de la foto más grande, o "" si el mensaje no trae foto. */
  photoFileId: string;
  isBot: boolean;
}

interface RawUser {
  id?: number | string;
  first_name?: string;
  last_name?: string;
  username?: string;
  is_bot?: boolean;
}

interface RawChat {
  id?: number | string;
  type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface RawMessage {
  message_id?: number | string;
  text?: string;
  caption?: string;
  from?: RawUser;
  chat?: RawChat;
  photo?: Array<{ file_id?: string; file_size?: number }>;
  sender_chat?: RawChat;
}

interface RawUpdate {
  message?: RawMessage;
  edited_message?: RawMessage;
  channel_post?: RawMessage;
  edited_channel_post?: RawMessage;
}

function fullName(user: RawUser | undefined): string {
  if (!user) return "";
  return [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
}

function largestPhoto(photo: RawMessage["photo"]): string {
  if (!Array.isArray(photo) || photo.length === 0) return "";
  const best = [...photo].sort(
    (a, b) => (b.file_size ?? 0) - (a.file_size ?? 0),
  )[0];
  return best?.file_id ?? "";
}

export function parseBotUpdate(update: unknown): BotMessage | null {
  if (!update || typeof update !== "object") return null;
  const raw = update as RawUpdate;
  const message =
    raw.message ??
    raw.edited_message ??
    raw.channel_post ??
    raw.edited_channel_post;
  if (!message || !message.chat) return null;

  const chatId = message.chat.id;
  const messageId = message.message_id;
  if (chatId === undefined || messageId === undefined) return null;

  const text = (message.text ?? message.caption ?? "").trim();
  const photoFileId = largestPhoto(message.photo);
  if (!text && !photoFileId) return null;

  // En un canal, el mensaje no lo firma una persona: lo firma el propio chat.
  const isChannel =
    message.chat.type === "channel" ||
    (message.chat.type === undefined && !message.from && !!message.sender_chat);

  const senderId = isChannel
    ? String(chatId)
    : String(message.from?.id ?? message.sender_chat?.id ?? chatId);
  const senderName = isChannel
    ? message.chat.title ?? message.sender_chat?.title ?? "Canal"
    : fullName(message.from) ||
      message.sender_chat?.title ||
      message.chat.title ||
      [message.chat.first_name, message.chat.last_name]
        .filter(Boolean)
        .join(" ");

  return {
    chatId: String(chatId),
    chatTitle:
      message.chat.title ||
      [message.chat.first_name, message.chat.last_name]
        .filter(Boolean)
        .join(" ") ||
      String(chatId),
    chatType: message.chat.type ?? (isChannel ? "channel" : "private"),
    senderId,
    senderName,
    senderUsername: message.from?.username ?? "",
    messageId: String(messageId),
    text,
    photoFileId,
    isBot: message.from?.is_bot === true,
  };
}
