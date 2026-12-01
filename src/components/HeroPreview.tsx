"use client";

/**
 * Esqueleto de la demo de portada.
 *
 * Reserva el mismo alto que la tarjeta real (unos 740 px en escritorio y 860
 * en móvil) y repite su estructura. Así, cuando el servidor termina de
 * calcular la demo y llega la tarjeta real, la página no salta ni parpadea.
 */
export function HeroPreview() {
  return (
    <div className="relative" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-accent/[0.06] blur-2xl" />

      <div className="card-shadow flex min-h-[860px] animate-pulse flex-col rounded-2xl border border-line bg-surface p-5 sm:min-h-[710px] lg:min-h-[743px]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-4 w-32 rounded bg-surface-2" />
            <span className="h-4 w-20 rounded-full bg-surface-2" />
          </div>
          <span className="h-3 w-28 rounded bg-surface-2" />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {[64, 72, 88].map((width) => (
            <span
              key={width}
              className="h-6 rounded-full bg-surface-2"
              style={{ width }}
            />
          ))}
        </div>

        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="flex-1">
            <span className="block h-4 w-48 rounded bg-surface-2" />
            <span className="mt-2 block h-3 w-64 max-w-full rounded bg-surface-2" />
          </div>
          <div className="shrink-0 text-right">
            <span className="ml-auto block h-3 w-20 rounded bg-surface-2" />
            <span className="mt-2 ml-auto block h-7 w-24 rounded bg-surface-2" />
          </div>
        </div>

        <div className="mt-4 flex-1 rounded-xl border border-line/70 bg-surface-2/40 p-3">
          <div className="flex items-center justify-between">
            <span className="h-3 w-24 rounded bg-surface-2" />
            <span className="h-3 w-16 rounded bg-surface-2" />
          </div>
          <div className="mt-4 h-[260px] rounded-lg bg-gradient-to-b from-surface-2/80 to-surface-2/20" />
          <div className="mt-3 flex justify-between">
            <span className="h-2 w-16 rounded bg-surface-2" />
            <span className="h-2 w-16 rounded bg-surface-2" />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-line/70">
          {[0, 1, 2].map((item) => (
            <div key={item} className="bg-surface px-3 py-2.5">
              <span className="block h-2.5 w-14 rounded bg-surface-2" />
              <span className="mt-2 block h-4 w-10 rounded bg-surface-2" />
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
          <span className="block h-3 w-full rounded bg-surface-2" />
          <span className="mt-2 block h-3 w-4/5 rounded bg-surface-2" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="h-8 w-40 rounded-full bg-surface-2" />
          <span className="h-8 w-32 rounded-full bg-surface-2" />
        </div>
      </div>
    </div>
  );
}
