const BETA_MODE = /^(1|true|yes)$/i.test(
  process.env.NEXT_PUBLIC_BETA_MODE?.trim() ?? "",
);
const ADSENSE_CLIENT = BETA_MODE
  ? ""
  : process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

/**
 * ads.txt de Google AdSense. Sin ID de editor devuelve una explicación en
 * texto en lugar de una línea inválida; AdSense no se carga hasta configurarlo.
 */
export function GET() {
  const publisher = ADSENSE_CLIENT.replace(/^ca-/, "");
  const body = publisher
    ? `google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`
    : BETA_MODE
      ? "# Oryon está en beta gratuita; AdSense desactivado.\n"
      : "# Configura NEXT_PUBLIC_ADSENSE_CLIENT con tu ID ca-pub-... para publicar ads.txt\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
