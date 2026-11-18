# Contribuir a Oryon

Gracias por el interés. Oryon se distribuye bajo **AGPL-3.0-only**; al enviar
una contribución aceptas que se publique bajo esa misma licencia.

## Requisitos

- Node.js 24
- npm
- Python 3 solo si vas a probar el puente de MetaTrader 5

## Puesta en marcha

```bash
npm ci
npm run db:push
npm run dev
```

La web queda en `http://localhost:3000`. La app de escritorio se abre con
`npm run desktop`; el instalador se genera con `npm run desktop:package`.

## Antes de enviar un cambio

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Los tests cubren las librerías puras y varios flujos de integración. Si tocas
autenticación, pagos, ejecución en vivo o migraciones, añade o actualiza tests.

## Estilo

- TypeScript estricto; no uses `any` si una unión o un tipo de Prisma sirve.
- Comentarios y mensajes de producto en español. La interfaz se traduce en
  `src/lib/i18n/messages/` a inglés, portugués, francés, alemán e italiano.
- Nada de secretos, correos reales ni datos personales en el código, los tests
  o los logs.
- No cambies el esquema de Prisma sin una migración en `prisma/migrations` y
  `prisma/postgres/migrations` (salvo que sea SQLite/Postgres específico).

## Pull requests

- Un cambio por PR, con una descripción clara y el motivo.
- Indica cómo lo has probado.
- No incluyas artefactos de build (`desktop/dist`, `.next`, `node_modules`,
  bases SQLite).
- Si el cambio afecta a la seguridad, sigue [SECURITY.md](SECURITY.md) en lugar
  de abrir un PR público con detalles explotables.

## Licencia de las contribuciones

Al enviar un PR aceptas que tu aportación se distribuya bajo AGPL-3.0-only y que
tienes derecho a hacerlo.
