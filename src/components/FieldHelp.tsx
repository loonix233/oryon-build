"use client";

/**
 * Ayuda de un control concreto.
 *
 * Un «?» al lado de la etiqueta abre una explicación breve sin salir de la
 * página. Es un `<details>` nativo: funciona con teclado y con lector de
 * pantalla. El panel se coloca en absoluto debajo del «?» para que abrirlo no
 * mueva el campo ni cambie el alto de la fila.
 */
export function FieldHelp({
  text,
  label = "Explicación",
}: {
  text: string;
  label?: string;
}) {
  return (
    <details className="group/help relative inline-flex align-baseline">
      <summary
        aria-label={label}
        title={label}
        className="flex h-4 w-4 cursor-pointer list-none items-center justify-center rounded-full border border-line text-[9px] leading-none text-muted/80 transition marker:content-none hover:border-accent/50 hover:text-accent group-open/help:border-accent/60 group-open/help:text-accent"
      >
        ?
      </summary>
      <span
        onClick={(event) => event.preventDefault()}
        className="absolute left-0 top-5 z-30 block w-64 max-w-[70vw] rounded-lg border border-line bg-paper px-3 py-2 text-left font-sans text-[10.5px] font-normal normal-case leading-relaxed tracking-normal text-muted shadow-lg"
      >
        {text}
      </span>
    </details>
  );
}
