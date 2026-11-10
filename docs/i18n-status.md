# Estado de idiomas de Oryon

Fecha: 2026-11-10

## Resumen

- **Español:** completo y es la versión de referencia.
- **Pantallas traducidas:** laboratorio, dashboard, operar, monitor, diario,
  cuenta, precios, cartera, copy, integraciones, ejecución, biblioteca pública,
  confianza, seguridad, descargas, estado del servicio, riesgo, onboarding,
  perfiles públicos y parada global.
- **Resto de la interfaz:** quedan **170 cadenas únicas** que caen al español. El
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
5. **Riesgo y perfiles:** 97 cadenas de riesgo, onboarding, perfiles públicos y
   parada global en `src/lib/i18n/messages/risk-profile.ts`.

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

## Zonas con más deuda (170 cadenas)

- Docs: 46.
- Transferencias, demo y rigor: 31.
- Aprender, comparativas, SEO, glosario y blog: 49.
- Cookies, shell legal, navegación, inicio y componentes auxiliares: el resto.

## Plan recomendado

1. Traducir docs y contenido editorial: aprender, comparativas, SEO, glosario y
   blog (88).
2. Terminar con navegación, inicio, cookies, shell legal, transferencias, demo y
   componentes auxiliares (82).
3. Bajar `MAX_MISSING` en `tests/i18n-coverage.test.ts` con cada bloque.
4. Mantener el español como fuente de verdad y congelar la versión legal
   revisada.
