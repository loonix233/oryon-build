"use client";

import { useEffect } from "react";

/**
 * Sustituye el desplegable nativo de todos los `<select>` por un menú con el
 * mismo aspecto que el panel «Más» de la cabecera.
 *
 * El `<select>` real sigue en el DOM: mantiene `name`, `value`, `required` y
 * los `onChange` de React. Solo se vuelve transparente y encima se pinta un
 * botón que abre el panel. Así ningún formulario ni componente cambia.
 */

const PANEL_CLASS =
  "fixed z-[90] max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-paper p-2 shadow-xl";
const ITEM_CLASS =
  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[12px] text-muted transition hover:bg-surface-2 hover:text-ink";
const ITEM_ACTIVE = "bg-surface-2 text-ink";
const GROUP_CLASS =
  "px-3 pb-1 pt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/60";
const CHEVRON =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

interface Enhanced {
  select: HTMLSelectElement;
  trigger: HTMLButtonElement;
  label: HTMLSpanElement;
  layout: () => void;
  sync: () => void;
  destroy: () => void;
}

const registry = new Map<HTMLSelectElement, Enhanced>();
let openPanel: { panel: HTMLElement; cleanup: () => void } | null = null;
let nextId = 0;

function closeMenu() {
  openPanel?.cleanup();
  openPanel = null;
}

function sameSelection(select: HTMLSelectElement, value: string): boolean {
  return select.value === value;
}

function enhance(select: HTMLSelectElement): void {
  const existing = registry.get(select);
  if (existing) {
    if (existing.trigger.isConnected) return;
    existing.destroy();
  }
  if (select.multiple) return;
  if (select.dataset.oryonSelect === "1") {
    // Marcado pero sin trigger (un re-render lo quitó): se vuelve a crear.
  }

  const parent = select.parentElement;
  if (!parent) return;

  if (getComputedStyle(parent).position === "static") {
    parent.style.position = "relative";
  }

  select.dataset.oryonSelect = "1";
  select.classList.add("oryon-select-native");
  // El foco va al botón visible; el select sigue siendo válido para el form.
  select.tabIndex = -1;

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "oryon-select-trigger";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const accessibleName =
    select.getAttribute("aria-label")?.trim() ||
    select.labels?.[0]?.textContent?.trim() ||
    select.name ||
    "";
  if (accessibleName) trigger.setAttribute("aria-label", accessibleName);

  const label = document.createElement("span");
  label.className = "oryon-select-label";
  const chevron = document.createElement("span");
  chevron.className = "oryon-select-chevron";
  chevron.innerHTML = CHEVRON;
  trigger.append(label, chevron);

  const copyLook = () => {
    const cs = getComputedStyle(select);
    const s = trigger.style;
    s.font = cs.font;
    s.fontFamily = cs.fontFamily;
    s.fontSize = cs.fontSize;
    s.fontWeight = cs.fontWeight;
    s.letterSpacing = cs.letterSpacing;
    // El select real está en transparente; el texto visible es este.
    s.color = "var(--color-ink)";
    s.backgroundColor = cs.backgroundColor;
    s.borderStyle = cs.borderStyle;
    s.borderWidth = cs.borderWidth;
    s.borderColor = cs.borderColor;
    s.borderRadius = cs.borderRadius;
    s.paddingTop = cs.paddingTop;
    s.paddingBottom = cs.paddingBottom;
    s.paddingLeft = cs.paddingLeft;
    s.paddingRight = "2rem";
    s.lineHeight = cs.lineHeight;
    s.whiteSpace = "nowrap";
    s.overflow = "hidden";
    s.textOverflow = "ellipsis";
  };

  const layout = () => {
    const rect = select.getBoundingClientRect();
    const visible = rect.width > 1 && rect.height > 1;
    trigger.style.display = visible ? "flex" : "none";
    if (!visible) return;
    trigger.style.left = `${select.offsetLeft}px`;
    trigger.style.top = `${select.offsetTop}px`;
    trigger.style.width = `${select.offsetWidth}px`;
    trigger.style.height = `${select.offsetHeight}px`;
  };

  const sync = () => {
    const option = select.options[select.selectedIndex];
    const text = (option?.textContent ?? "").trim();
    if (label.textContent !== text) label.textContent = text;
    label.style.opacity = select.value ? "1" : "0.65";
    trigger.disabled = select.disabled;
    trigger.setAttribute("aria-disabled", String(select.disabled));
    layout();
  };

  const buildPanel = () => {
    const panel = document.createElement("div");
    panel.className = PANEL_CLASS;
    panel.setAttribute("role", "listbox");

    const items: HTMLButtonElement[] = [];

    for (const child of Array.from(select.children)) {
      if (child instanceof HTMLOptGroupElement) {
        const groupLabel = document.createElement("p");
        groupLabel.className = GROUP_CLASS;
        groupLabel.textContent = child.label;
        panel.append(groupLabel);
        for (const option of Array.from(child.children)) {
          if (!(option instanceof HTMLOptionElement)) continue;
          const button = createOption(option, items);
          panel.append(button);
        }
        continue;
      }
      if (child instanceof HTMLOptionElement) {
        panel.append(createOption(child, items));
      }
    }

    return { panel, items };
  };

  const createOption = (
    option: HTMLOptionElement,
    items: HTMLButtonElement[],
  ) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${ITEM_CLASS} oryon-select-option`;
    button.setAttribute("role", "option");
    button.disabled = option.disabled;
    const selected = sameSelection(select, option.value);
    if (selected) {
      button.classList.add(...ITEM_ACTIVE.split(" "));
      button.setAttribute("aria-selected", "true");
    }
    const text = document.createElement("span");
    text.textContent = option.textContent ?? "";
    button.append(text);
    if (selected) {
      const tick = document.createElement("span");
      tick.className = "font-mono text-[10px] text-accent";
      tick.textContent = "✓";
      button.append(tick);
    }
    button.addEventListener("click", () => {
      select.value = option.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      sync();
      closeMenu();
      trigger.focus();
    });
    items.push(button);
    return button;
  };

  const positionPanel = (panel: HTMLElement) => {
    const rect = select.getBoundingClientRect();
    const width = Math.max(rect.width, 190);
    panel.style.width = `${width}px`;
    panel.style.left = `${Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    )}px`;

    // Se limita el alto al hueco real: si no cabe debajo, se abre arriba sin
    // tapar el propio desplegable. El resto se recorre con scroll.
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const available = Math.max(120, openUp ? spaceAbove : spaceBelow);
    panel.style.maxHeight = `${Math.min(available, window.innerHeight * 0.65)}px`;

    panel.style.top = openUp
      ? `${Math.max(8, rect.top - panel.offsetHeight - 6)}px`
      : `${rect.bottom + 6}px`;
  };

  const open = () => {
    if (select.disabled) return;
    if (openPanel) {
      const wasOpen = openPanel.panel.dataset.for === String(select.dataset.oryonId);
      closeMenu();
      if (wasOpen) return;
    }

    copyLook();
    const { panel, items } = buildPanel();
    panel.dataset.for = String(select.dataset.oryonId);
    trigger.setAttribute("aria-expanded", "true");
    document.body.append(panel);
    positionPanel(panel);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.contains(target) || trigger.contains(target)) return;
      close();
    };
    // El panel sigue al select si la página o un contenedor se desplazan.
    const onScroll = () => {
      if (panel.isConnected) positionPanel(panel);
    };
    const onResize = () => close();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        trigger.focus();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        event.key === "ArrowDown"
          ? Math.min(items.length - 1, index + 1)
          : Math.max(0, index - 1);
      items[next]?.focus();
    };

    const close = () => {
      trigger.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onKeyDown, true);
      panel.remove();
      if (openPanel?.panel === panel) openPanel = null;
    };

    openPanel = { panel, cleanup: close };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onKeyDown, true);
    items.find((item) => !item.disabled)?.focus();
  };

  const id = (nextId += 1);
  select.dataset.oryonId = String(id);
  trigger.dataset.for = String(id);
  trigger.addEventListener("click", open);
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  });

  const onSelectChange = () => sync();
  select.addEventListener("change", onSelectChange);

  parent.append(trigger);
  copyLook();
  sync();

  const enhanced: Enhanced = {
    select,
    trigger,
    label,
    layout,
    sync,
    destroy: () => {
      select.removeEventListener("change", onSelectChange);
      trigger.remove();
      select.classList.remove("oryon-select-native");
      delete select.dataset.oryonSelect;
      registry.delete(select);
    },
  };
  registry.set(select, enhanced);
}

export function SelectMenu() {
  useEffect(() => {
    const scan = () => {
      registry.forEach((entry, select) => {
        if (!select.isConnected) entry.destroy();
      });
      document
        .querySelectorAll<HTMLSelectElement>("select:not([multiple])")
        .forEach((select) => enhance(select));
    };

    scan();

    const observer = new MutationObserver(() => scan());
    observer.observe(document.body, { childList: true, subtree: true });

    let frame = 0;
    const onScrollOrResize = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        registry.forEach((entry) => entry.layout());
      });
    };
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);

    // React cambia el valor sin emitir eventos; un latido lento sincroniza.
    const timer = window.setInterval(() => {
      registry.forEach((entry) => entry.sync());
    }, 800);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      window.clearInterval(timer);
      if (frame) cancelAnimationFrame(frame);
      closeMenu();
      registry.forEach((entry) => entry.destroy());
    };
  }, []);

  return null;
}
