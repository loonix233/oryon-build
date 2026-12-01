import { prisma } from "@/lib/db";

/**
 * ¿El usuario ha silenciado este grupo o canal?
 *
 * El panel guarda la decisión en `TelegramChat` (grupos y canales donde la
 * cuenta ya está) o en `TelegramChannel` (canales públicos leídos desde fuera).
 * Silenciar tiene que mandar por encima de la lista blanca y del bot: si el
 * chat está apagado, no entra ninguna señal nueva.
 *
 * Un chat privado de una persona no tiene fila aquí y nunca se considera
 * silenciado por esta vía.
 */
export async function chatIsMuted(
  userId: string,
  chatId: string,
): Promise<boolean> {
  if (!chatId) return false;

  try {
    const chat = await prisma.telegramChat.findUnique({
      where: { userId_chatId: { userId, chatId } },
      select: { enabled: true },
    });
    if (chat && !chat.enabled) return true;

    const channel = await prisma.telegramChannel.findFirst({
      where: { userId, chatId },
      select: { enabled: true },
    });
    return Boolean(channel && !channel.enabled);
  } catch {
    // Si la tabla aún no existe (instalación recién migrada) no se bloquea
    // nada: el resto de filtros sigue actuando.
    return false;
  }
}
