import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { OfflineRedirect } from "@/components/OfflineRedirect";

export const metadata: Metadata = {
  title: "Sin conexión",
  robots: { index: false, follow: false },
};

/** Página de respaldo que sirve el service worker cuando no hay red. */
export default async function OfflinePage() {
  const requestHeaders = await headers();
  const host = (
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    ""
  ).toLowerCase();
  const blockedHost = host === "oryonai.es" || host === "www.oryonai.es";

  return (
    <>
      {blockedHost && (
        <meta
          httpEquiv="refresh"
          content="0;url=https://oryon-six.vercel.app/"
        />
      )}
      <OfflineRedirect />
      <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
        Oryon
      </p>
      <h1 className="mt-4 font-display text-[36px] leading-none text-ink">
        Sin conexión
      </h1>
      <p className="mt-4 text-[13px] leading-[1.8] text-muted">
        El navegador no puede llegar al servidor ahora mismo. Los datos de
        mercado y los backtests necesitan conexión; el resto de la app volverá
        cuando recuperes la red.
      </p>
      <Link
        href="/"
        className="mt-4 rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
      >
        Reintentar
      </Link>
      </main>
    </>
  );
}
