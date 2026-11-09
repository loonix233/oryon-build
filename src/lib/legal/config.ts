/**
 * Datos del titular que aparecen en los textos legales.
 *
 * No son asesoramiento jurídico: son plantillas. Antes de cobrar en un país
 * concreto, revisa las cláusulas obligatorias con un profesional local y
 * completa estas variables con los datos reales de la empresa o autónomo.
 */
export const LEGAL_VERSION = "2026-11-09";

function value(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

export const LEGAL = {
  brand: "Oryon",
  version: LEGAL_VERSION,
  operator: value("ORYON_LEGAL_NAME", "Titular de Oryon"),
  tradeName: value("ORYON_LEGAL_TRADE_NAME", "Oryon"),
  address: value(
    "ORYON_LEGAL_ADDRESS",
    "Dirección pendiente de configurar (ORYON_LEGAL_ADDRESS)",
  ),
  country: value("ORYON_LEGAL_COUNTRY", "España"),
  email: value("ORYON_LEGAL_EMAIL", "hugo.losilla09@gmail.com"),
  vatId: value("ORYON_LEGAL_VAT_ID", ""),
  registry: value("ORYON_LEGAL_REGISTRY", ""),
  jurisdiction: value("ORYON_LEGAL_JURISDICTION", "España"),
  hosting: value(
    "ORYON_LEGAL_HOSTING",
    "Vercel Inc. y proveedores de infraestructura equivalentes",
  ),
  dpoEmail: value("ORYON_LEGAL_DPO_EMAIL", ""),
  updatedAt: "9 de noviembre de 2026",
} as const;

export function legalIdentityComplete(): boolean {
  return (
    Boolean(LEGAL.operator) &&
    !LEGAL.operator.toLowerCase().includes("titular de oryon") &&
    !LEGAL.address.includes("pendiente")
  );
}
