/**
 * Cloudflare Turnstile (captcha invisible).
 *
 * Es opcional: sin `TURNSTILE_SECRET_KEY` no se exige nada y el registro sigue
 * funcionando como siempre. Con la clave puesta, el navegador debe resolver el
 * reto y el servidor lo comprueba contra Cloudflare.
 */

const VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function turnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

export async function verifyTurnstile(
  token: string,
  ip?: string,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "local") body.set("remoteip", ip);

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    // Si Cloudflare no responde, no se bloquea el registro legítimo.
    return true;
  }
}
