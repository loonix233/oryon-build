import Link from "next/link";

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-ink/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-mono text-[15px] tracking-tight text-white">
            oryon
          </span>
          <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted">
            build
          </span>
        </Link>

        <nav className="flex items-center gap-6 text-sm text-muted">
          <Link href="/lab" className="transition hover:text-white">
            Laboratorio
          </Link>
          <Link href="/strategies" className="transition hover:text-white">
            Estrategias
          </Link>
          <Link
            href="/lab"
            className="rounded-md bg-accent px-3 py-1.5 font-medium text-ink transition hover:brightness-110"
          >
            Abrir editor
          </Link>
        </nav>
      </div>
    </header>
  );
}
