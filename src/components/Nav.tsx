import Link from "next/link";

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-ink/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="font-display text-[22px] leading-none tracking-tight text-white">
            oryon
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.28em] text-muted transition group-hover:text-accent">
            build
          </span>
        </Link>

        <nav className="flex items-center gap-7 text-[13px] text-muted">
          <Link
            href="/lab"
            className="transition-colors hover:text-white"
          >
            Laboratorio
          </Link>
          <Link
            href="/strategies"
            className="transition-colors hover:text-white"
          >
            Estrategias
          </Link>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <Link
            href="/lab"
            className="hidden rounded-full border border-line px-4 py-1.5 text-[12px] text-white/90 transition-colors hover:border-accent/50 hover:text-accent sm:block"
          >
            Abrir editor
          </Link>
        </nav>
      </div>
    </header>
  );
}
