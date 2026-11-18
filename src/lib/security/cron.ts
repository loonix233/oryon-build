import { timingSafeEqual } from "node:crypto";

/**
 * Autorización de los cron jobs.
 *
 * Vercel Cron firma con `CRON_SECRET`; el GitHub Action usa
 * `ORYON_CRON_SECRET`. Se aceptan ambos nombres y ambos headers para que un
 * cambio de scheduler no rompa el otro. La comparación es timing-safe.
 */
function cronSecrets(): string[] {
  return [
    process.env.ORYON_CRON_SECRET?.trim() ?? "",
    process.env.CRON_SECRET?.trim() ?? "",
  ].filter((value) => value.length > 0);
}

export function isCronRequest(request: Request): boolean {
  const header =
    request.headers.get("authorization") ??
    request.headers.get("x-oryon-cron") ??
    "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;

  const given = Buffer.from(token, "utf8");
  return cronSecrets().some((secret) => {
    const expected = Buffer.from(secret, "utf8");
    return (
      given.length === expected.length && timingSafeEqual(given, expected)
    );
  });
}
