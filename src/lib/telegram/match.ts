/**
 * Filtro de la lista blanca de Telegram.
 *
 * Es una función pura (sin base de datos ni red) para poder probar la regla
 * exacta con la que se decide si un mensaje entra o no.
 */

export interface WhitelistRule {
  senderId: string;
  chatRef: string;
}

export interface MessageRef {
  senderId: string;
  chatId: string;
  chatTitle: string;
  chatUsername: string;
}

export function chatMatches(
  chatRef: string,
  chatId: string,
  chatTitle: string,
  chatUsername: string,
): boolean {
  const ref = chatRef.trim();
  if (!ref) return true;

  if (ref.startsWith("@")) {
    // Ni el título ni el usuario del chat llevan la arroba ("Oryon", no
    // "@Oryon"), así que se compara sin ella.
    const needle = ref.slice(1).toLowerCase();
    return (
      chatTitle.toLowerCase().includes(needle) ||
      chatUsername.toLowerCase() === needle
    );
  }
  return ref === chatId;
}

/**
 * Una regla con `senderId` deja pasar solo a esa persona.
 * Una regla sin `senderId` deja pasar a cualquiera… pero únicamente dentro del
 * chat indicado; sin chat no vale nada (evita leer todos los chats por error).
 */
export function senderAllowed(rule: WhitelistRule, message: MessageRef): boolean {
  const senderMatches = rule.senderId
    ? rule.senderId === message.senderId
    : rule.chatRef.trim() !== "";

  return (
    senderMatches &&
    chatMatches(
      rule.chatRef,
      message.chatId,
      message.chatTitle,
      message.chatUsername,
    )
  );
}
