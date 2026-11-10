# Estado de idiomas de Oryon

Fecha: 2026-11-10

## Resumen

- **Español:** completo y es la versión de referencia.
- **Inglés, portugués, francés, alemán e italiano:** los diccionarios tienen
  paridad de claves (el test `i18n-parity` pasa), pero **no cubren todas las
  cadenas usadas**. Alrededor de 955 textos siguen cayendo al español.
- **Legal:** español vinculante; inglés es un resumen de cortesía. El resto de
  idiomas muestra un aviso y enlaza al español. No se han traducido los textos
  legales a máquina para no dar una falsa garantía jurídica.
- **Contenido SEO/blog/glosario:** está en español. Los artículos no se han
  traducido; el hreflang existe, pero el contenido no es multilingüe real.
- **Documentación y páginas de confianza/estado/seguridad:** principalmente en
  español.

## Qué se ha corregido en el repaso

- Mojibake visible en `StrategyLab`, rutas de Telegram y comentarios MQL5
  (`TamaÃ±o`, `MÃºltiplo`, `sesiÃ³n`, etc.).
- Typo: “Oryon no custodía tu dinero” → “no custodia”.
- Test de cobertura para evitar que la deuda de traducciones siga creciendo:
  `tests/i18n-coverage.test.ts`.

## Zonas con más deuda

- `StrategyLab` y `PortfolioLab` (etiquetas y ayudas).
- `/ejecucion`, `/docs`, `/precios`, `/confianza`, `/biblioteca`.
- Nuevas features: monitor, diario, integraciones, escritorio, AdSense/cookies.
- Artículos SEO y páginas de mercado/temporalidad/tipo.

## Plan recomendado

1. Priorizar la interfaz que usa el cliente: laboratorio, dashboard, operar,
   monitor, diario, cuenta y precios.
2. Traducir con revisión humana o profesional; no usar traducción automática
   para términos legales.
3. Bajar `MAX_MISSING` en `tests/i18n-coverage.test.ts` a medida que se
   traduzcan bloques.
4. Mantener el español como fuente de verdad y congelar la versión legal
   revisada.
5. Traducir el contenido SEO solo cuando haya una estrategia de contenidos por
   país; hreflang sin contenido equivalente no aporta.
