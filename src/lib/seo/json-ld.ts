/**
 * Serializa datos para `application/ld+json` de forma segura.
 *
 * `JSON.stringify` no escapa `<`, así que un título con `</script>` podría
 * cerrar la etiqueta y colar HTML. Sustituir esos caracteres por escapes
 * Unicode produce el mismo JSON pero no puede romper el documento.
 */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
