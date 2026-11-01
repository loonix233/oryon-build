import { Nav } from "@/components/Nav";
import { ContactForm } from "@/components/ContactForm";

export const metadata = {
  title: "Contacto",
};

export default function ContactoPage() {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              atenciÃ³n 24 h
            </p>
            <h1 className="mt-3 font-display text-[clamp(40px,7vw,72px)] leading-[0.95] tracking-tight text-ink">
              Contacto
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-muted">
              Â¿Tienes un problema, una duda o una sugerencia? EscrÃ­beme y te
              respondo lo antes posible. Solo se permite un mensaje por hora.
            </p>
          </div>
        </header>

        <ContactForm />

        <p className="mt-6 text-[11px] leading-relaxed text-muted">
          Los mensajes se envÃ­an por correo a soporte. Solo se permite un envÃ­o
          por hora para evitar spam. Si tienes una urgencia, incluye tu correo
          en el mensaje.
        </p>
      </main>
    </>
  );
}