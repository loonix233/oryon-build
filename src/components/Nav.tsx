import Link from "next/link";
import { Suspense } from "react";
import { NavUser } from "@/components/NavUser";

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="font-display text-[23px] leading-none tracking-tight text-ink">
            oryon
          </span>
        </Link>

        <nav className="flex items-center gap-4 text-[13px] text-muted sm:gap-6">
          <Link href="/lab" className="transition-colors hover:text-ink">
            Laboratorio
          </Link>
          <Link href="/strategies" className="transition-colors hover:text-ink">
            Estrategias
          </Link>
          <Link href="/operador" className="transition-colors hover:text-ink">
            Operador
          </Link>
          <Link href="/copy" className="transition-colors hover:text-ink">
            Copy
          </Link>
          <Link href="/operar" className="transition-colors hover:text-ink">
            Operar
          </Link>
          <Link href="/bot" className="transition-colors hover:text-ink">
            Piloto
          </Link>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <Link
            href="/lab"
            className="hidden rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 sm:block"
          >
            Abrir editor
          </Link>
          <Suspense
            fallback={
              <span className="h-7 w-24 animate-pulse rounded-full bg-surface-2" />
            }
          >
            <NavUser />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
