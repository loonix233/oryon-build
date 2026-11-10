# Estado de idiomas de Oryon

Fecha: 2026-11-10

## Resumen

- **Español:** completo y es la versión de referencia.
- **Pantallas traducidas:** laboratorio, dashboard, operar, monitor, diario,
  cuenta, precios, cartera, copy, integraciones, ejecución, biblioteca pública,
  confianza, seguridad, descargas y estado del servicio están en inglés,
  portugués, francés, alemán e italiano. El test `i18n-coverage` falla si vuelve a
  aparecer una cadena sin traducir en ellas.
- **Resto de la interfaz:** quedan **267 cadenas únicas** que caen al español. El
  test global está congelado en ese número y hay que bajarlo al traducir cada
  bloque.
- **Legal:** español vinculante; inglés es un resumen de cortesía. El resto de
  idiomas muestra un aviso y enlaza al español. No se han traducido los textos
  legales a máquina para no dar una falsa garantía jurídica.
- **Contenido SEO/blog/glosario:** está en español. Los artículos no se han
  traducido; el hreflang existe, pero el contenido no es multilingüe real.

## Bloques traducidos

1. **Siete pantallas prioritarias:** 310 cadenas en
   `src/lib/i18n/messages/priority.ts`.
2. **Producto:** 145 cadenas de cartera, copy e integraciones en
   `src/lib/i18n/messages/product.ts`.
3. **Ejecución y biblioteca:** 121 cadenas en
   `src/lib/i18n/messages/execution-library.ts`.
4. **Páginas públicas:** 112 cadenas de confianza, seguridad, descargas y estado
   en `src/lib/i18n/messages/public-pages.ts`.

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
- El test de cobertura comprueba que las pantallas ya traducidas no vuelvan a
  caer al español.

## Zonas con más deuda (267 cadenas)

- Docs: 46.
- Riesgo: 32.
- Onboarding: 22; RiskStopButton: 21; perfiles públicos: 25.
- Transferencias: 11; demo, rigor y SEO: 29.
- Aprender, comparativas, glosario y blog: 33.
- Navegación, cookies, shell legal, inicio y contacto: el resto.

## Plan recomendado

1. Traducir riesgo, onboarding, perfiles y botón de parada (100).
2. Seguir con docs y contenido editorial (SEO, blog, glosario, comparativas).
3. Terminar con navegación, cookies, inicio y componentes auxiliares.
4. Bajar `MAX_MISSING` en `tests/i18n-coverage.test.ts` con cada bloque.
5. Mantener el español como fuente de verdad y congelar la versión legal
   revisada.
