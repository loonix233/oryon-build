import Link from "next/link";

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="font-display text-[23px] leading-none tracking-tight text-ink">
            oryon
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.28em] text-muted transition group-hover:text-accent-2">
            build
          </span>
        </Link>

        <nav className="flex items-center gap-7 text-[13px] text-muted">
          <Link href="/lab" className="transition-colors hover:text-ink">
            Laboratorio
          </Link>
          <Link href="/strategies" className="transition-colors hover:text-ink">
            Estrategias
          </Link>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <Link
            href="/lab"
            className="hidden rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 sm:block"
          >
            Abrir editor
          </Link>
        </nav>
      </div>
    </header>
  );
}
