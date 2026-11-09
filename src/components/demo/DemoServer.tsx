import Link from "next/link";
import { connection } from "next/server";
import { InteractiveDemo } from "@/components/InteractiveDemo";
import { DEMO_PRESETS, runDemoBacktest } from "@/lib/demo/backtest";

/**
 * Demo de la portada: se resuelve en la petición y se transmite dentro de un
 * Suspense. No bloquea el resto de la home y no necesita registro.
 */
export async function DemoServer() {
  await connection();

  let initial: Awaited<ReturnType<typeof runDemoBacktest>> | null = null;
  try {
    initial = await runDemoBacktest("ema");
  } catch {
    initial = null;
  }

  if (!initial) {
    return (
      <div className="card-shadow rounded-2xl border border-line bg-surface p-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          demo
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          No se pudo ejecutar la demo en este momento. Puedes abrir el
          laboratorio y probar el backtest con datos sintéticos.
        </p>
        <Link
          href="/lab"
          className="mt-4 inline-flex rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper"
        >
          Abrir el laboratorio
        </Link>
      </div>
    );
  }

  return (
    <InteractiveDemo
      initial={initial}
      presets={DEMO_PRESETS.map((preset) => ({
        key: preset.key,
        label: preset.label,
        tagline: preset.tagline,
      }))}
    />
  );
}
