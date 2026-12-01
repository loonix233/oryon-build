import pkg from "../../package.json";

/**
 * Versión pública de la app. Se toma de `package.json` en tiempo de
 * compilación, así que al subir la versión (release) el pie de página cambia
 * solo, sin tocar componentes.
 */
export const APP_VERSION =
  (pkg as { version?: string }).version?.trim() || "0.0.0";
