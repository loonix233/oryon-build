# Estado de idiomas de Oryon

Fecha: 2026-11-10

## Resumen

- **Español:** completo y es la versión de referencia.
- **Pantallas prioritarias:** laboratorio, dashboard, operar, monitor, diario,
  cuenta y precios están traducidas al inglés, portugués, francés, alemán e
  italiano. El test `i18n-coverage` falla si vuelve a aparecer una cadena sin
  traducir en esas pantallas.
- **Resto de la interfaz:** quedan **645 cadenas únicas** que caen al español.
  El test global está congelado en ese número y hay que bajarlo al traducir cada
  bloque.
- **Legal:** español vinculante; inglés es un resumen de cortesía. El resto de
  idiomas muestra un aviso y enlaza al español. No se han traducido los textos
  legales a máquina para no dar una falsa garantía jurídica.
- **Contenido SEO/blog/glosario:** está en español. Los artículos no se han
  traducido; el hreflang existe, pero el contenido no es multilingüe real.
- **Documentación y páginas de confianza/estado/seguridad:** principalmente en
  español.

## Qué se ha traducido en este bloque

- 310 cadenas de las siete pantallas prioritarias, en los cinco idiomas.
- Nuevo bloque `src/lib/i18n/messages/priority.ts` con una fila por cadena y las
  seis versiones alineadas (es, en, pt, fr, de, it).
- Se separó la frecuencia `diaria` del sustantivo `diario` para que el monitor no
  muestre “Journal” al indicar una comprobación diaria.
- Integrado en `src/lib/i18n/dictionaries.ts` antes del glosario, para que la
  terminología de trading siga mandando.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (261 tests) y `npm run build`
  pasan.
- Comprobado con el servidor de producción: `/precios` y `/lab` muestran el texto
  en inglés, alemán, francés, italiano y portugués con `?lang=xx`.
- Las claves españolas que aparecen en el HTML son el diccionario serializado,
  no texto visible; la interfaz renderizada usa la traducción.

## Zonas con más deuda (645 cadenas)

- `PortfolioLab` (cartera): 63.
- `/ejecucion`, `/docs`, `/confianza`, `/biblioteca`, `/seguridad`, `/descargar`.
- `CopyRiskPanel`, integraciones y ajustes de notificaciones fuera de cuenta.
- Artículos SEO y páginas de mercado/temporalidad/tipo.

## Plan recomendado

1. Traducir cartera, copy e integraciones, que son las pantallas de producto que
   más se usan después de las siete prioritarias.
2. Seguir con ejecución, biblioteca, confianza, seguridad y descargas.
3. Dejar para el final el contenido SEO/blog y la documentación extensa.
4. Bajar `MAX_MISSING` en `tests/i18n-coverage.test.ts` con cada bloque.
5. Mantener el español como fuente de verdad y congelar la versión legal
   revisada.
