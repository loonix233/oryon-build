/**
 * Borrador del laboratorio. Vive en sessionStorage para que probar sin cuenta
 * no pierda cambios al ir a /login y volver, y para que el onboarding o un
 * enlace compartido puedan abrir una estrategia directamente en el editor.
 */
import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

export const LAB_DRAFT_KEY = "oryon:lab-draft";

export function saveLabDraft(strategy: Strategy): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(LAB_DRAFT_KEY, JSON.stringify(strategy));
    return true;
  } catch {
    return false;
  }
}

export function readLabDraft(): Strategy | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(LAB_DRAFT_KEY);
    if (!raw) return null;
    const validation = validateStrategy(JSON.parse(raw));
    return validation.ok ? validation.strategy : null;
  } catch {
    return null;
  }
}

export function clearLabDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(LAB_DRAFT_KEY);
  } catch {
    // sessionStorage puede estar bloqueado; no es crítico.
  }
}
