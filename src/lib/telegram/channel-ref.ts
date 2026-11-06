/**
 * Normaliza lo que el usuario escribe para apuntar a un canal público.
 *
 * Solo se admiten canales públicos: su historial se puede leer con la cuenta
 * personal sin entrar ni añadir un bot. Los enlaces de invitación (`t.me/+…`)
 * son privados y obligan a unirse, así que se rechazan aquí.
 */

const USERNAME = /^[A-Za-z0-9_]{4,32}$/;

export function normalizeChannelRef(input: string): string {
  let value = (input ?? "").trim();
  if (!value) return "";

  // Quita el esquema y el dominio si han pegado un enlace completo.
  value = value.replace(/^https?:\/\//i, "").replace(/^www\./i, "");

  const link = value.match(/^(?:t\.me|telegram\.me|telegram\.dog)\/(.+)$/i);
  if (link) {
    const rest = (link[1] ?? "").split(/[?#]/)[0].replace(/\/+$/, "");
    // Invitaciones privadas o enlaces de unirse a un grupo.
    if (!rest || rest.startsWith("+") || /^joinchat\//i.test(rest)) return "";
    value = rest.split("/")[0];
  }

  value = value.replace(/^@/, "").trim();

  // Un id numérico solo vale si la cuenta ya lo tiene en su lista de chats;
  // aun así se deja pasar para que el cliente lo intente resolver.
  if (/^-?\d+$/.test(value)) return value;

  if (!USERNAME.test(value)) return "";
  return `@${value}`;
}
