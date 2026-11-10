# Estado de idiomas de Oryon

Fecha: 2026-11-10

## Resumen

- **Español:** completo y es la versión de referencia.
- **Interfaz:** todas las cadenas de interfaz están traducidas al inglés,
  portugués, francés, alemán e italiano. El test `i18n-coverage` está en **0
  cadenas sin traducir**: si aparece una nueva, falla.
- **Legal:** español vinculante; inglés es un resumen de cortesía. El resto de
  idiomas muestra un aviso y enlaza al español. No se han traducido los textos
  legales a máquina para no dar una falsa garantía jurídica.
- **Contenido editorial largo:** los artículos del blog y las guías extensas
  siguen en español. Su interfaz (títulos, navegación, llamadas a la acción) sí
  está traducida. El hreflang existe, pero el cuerpo de los artículos no es
  multilingüe real.

## Bloques traducidos

| Bloque | Cadenas | Archivo |
|---|---:|---|
| Siete pantallas prioritarias | 310 | `priority.ts` |
| Cartera, copy e integraciones | 145 | `product.ts` |
| Ejecución y biblioteca | 121 | `execution-library.ts` |
| Confianza, seguridad, descargas y estado | 112 | `public-pages.ts` |
| Riesgo, onboarding, perfiles y parada | 97 | `risk-profile.ts` |
| Docs y contenido editorial | 85 | `editorial.ts` |
| Navegación, inicio, cookies y auxiliares | 85 | `interface.ts` |
| **Total** | **955** | |

Cada bloque usa una fila por cadena y las seis versiones alineadas
(es, en, pt, fr, de, it). Se integran en `src/lib/i18n/dictionaries.ts` antes del
glosario, para que la terminología de trading siga mandando.

También se separó la frecuencia `diaria` del sustantivo `diario` para que el
monitor no muestre “Journal” al indicar una comprobación diaria.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` pasan.
- Comprobado con el servidor de producción: `/precios` y `/lab` muestran el texto
  en inglés, alemán, francés, italiano y portugués con `?lang=xx`.
- Las claves españolas que aparecen en el HTML son el diccionario serializado,
  no texto visible; la interfaz renderizada usa la traducción.
- El test de cobertura bloquea cualquier cadena nueva sin traducir.

## Lo que queda fuera de i18n

- Datos legales: dirección y NIF.
- Dominio público y variables `ORYON_APP_URL` / `NEXT_PUBLIC_APP_URL`.
- Stripe, AdSense y Sentry.
- Firma del instalador.
- Traducción del cuerpo de los artículos del blog, si se decide hacer.
