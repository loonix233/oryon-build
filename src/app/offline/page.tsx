import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sin conexión",
  robots: { index: false, follow: false },
};

/** Página de respaldo que sirve el service worker cuando no hay red. */
export default function OfflinePage() {
  return (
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
      <p className="mt-4 max-w-md text-[11px] leading-relaxed text-muted/70">
        Si estás en una red que bloquea oryonai.es, prueba el acceso
        alternativo:
      </p>
      <Link
        href="/"
        className="mt-4 rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
      >
        Reintentar
      </Link>
      <a
        href="https://oryon-six.vercel.app/"
        className="mt-3 rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink transition hover:border-accent/40 hover:text-accent"
      >
        Abrir en oryon-six.vercel.app
      </a>
    </main>
  );
}
