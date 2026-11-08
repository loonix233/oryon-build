"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18nProvider";

/**
 * Ayuda de un control concreto.
 *
 * El panel se dibuja en un portal fijo sobre la página: así no lo recorta el
 * `overflow-hidden` de las tarjetas ni se sale por el borde de la ventana.
 */
export function FieldHelp({
  text,
  label = "Explicación",
}: {
  text: string;
  label?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    width: number;
    up: boolean;
  } | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const place = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - width - 8),
    );
    const up = window.innerHeight - rect.bottom < 190;

    setPosition({
      left,
      top: up ? rect.top - 8 : rect.bottom + 8,
      width,
      up,
    });
  };

  useEffect(() => {
    if (!open) return;

    place();

    const onResize = () => place();
    const onScroll = () => place();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t(label)}
        aria-expanded={open}
        title={t(label)}
        onClick={(event) => {
          // Dentro de un <label>: el clic no debe activar el campo.
          event.preventDefault();
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        className={`inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border text-[9px] leading-none transition ${
          open
            ? "border-accent/60 text-accent"
            : "border-line text-muted/80 hover:border-accent/50 hover:text-accent"
        }`}
      >
        ?
      </button>

      {open && position
        ? createPortal(
            <div
              ref={panelRef}
              role="tooltip"
              style={{
                position: "fixed",
                left: position.left,
                top: position.top,
                width: position.width,
                transform: position.up ? "translateY(-100%)" : undefined,
                zIndex: 90,
              }}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-left font-sans text-[10.5px] font-normal normal-case leading-relaxed tracking-normal text-muted shadow-lg"
            >
              {t(text)}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
