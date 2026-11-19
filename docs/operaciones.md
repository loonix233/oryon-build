# Operaciones de Oryon

Runbook corto para el día a día: desplegar, publicar una versión, volver atrás y
mirar qué falla. No sustituye al README (manual del producto).

## Desplegar la web

La web se despliega en Vercel. El build (`npm run build` → `scripts/vercel-build.mjs`)
aplica las migraciones de Postgres, genera Prisma y compila Next.

```bash
git push origin main
npm run deploy          # npx vercel --prod
```

Comprobar después:

```bash
curl -s -o NUL -w "%{http_code}\n" https://oryon-six.vercel.app/api/status
```

Debe devolver `200`. Las migraciones se ven en los logs del despliegue:

```bash
npx vercel@latest inspect <url-del-despliegue> --logs
```

## Publicar una versión de escritorio

1. Sube la versión en `package.json` (por ejemplo `0.1.33`).
2. Escribe las notas en un archivo de texto (una línea por punto).
3. Publica:

```bash
npm run desktop:release -- --notes-file C:\ruta\notas.txt
```

El script empaqueta, firma si hay certificado, sube el `.exe` al primer destino
disponible (hosting propio → S3/R2 → Vercel Blob → GitHub), reescribe
`latest.yml` y `releases.json`, y retira las versiones antiguas (deja las dos
últimas).

4. Publica los manifiestos:

```bash
git add public/downloads
git commit -m "release: Oryon 0.1.33"
git push origin main
npm run deploy
```

5. Verifica:

```bash
curl.exe -sS -L -o NUL -w "%{http_code} %{size_download}\n" ^
  (Get-Content https://oryon-six.vercel.app/downloads/latest.yml | Select-String "url:").Line
```

Y comprueba que `latest.yml` empieza por `version: 0.1.33` y que el tamaño
coincide con el `.exe`.

## Volver atrás

- **Web**: Vercel → *Deployments* → elige el anterior → *Promote to Production*.
  No hay que tocar git.
- **Instalador**: el autoactualizador solo mira `latest.yml`. Para volver a la
  versión anterior, restaura `public/downloads/latest.yml` y `releases.json`
  desde el commit anterior y despliega. El `.exe` sigue disponible porque se
  conservan dos versiones.
- **Base de datos**: las migraciones son aditivas; no hay *down*. Si un cambio
  rompe, se corrige con una migración nueva, no se edita la aplicada.

## Mirar qué falla

| Qué | Dónde |
|---|---|
| Estado general | `/estado` y `/api/status` |
| Errores de servidor | `/errores` (solo el operador) y la tabla `ErrorLog` |
| Aviso inmediato | Email a `ORYON_CONTACT_TO` la primera vez que aparece un fallo |
| Logs de Vercel | `npx vercel@latest logs --since 1h` |
| CI | `gh run list --workflow ci.yml --repo loonix233/oryon-build` |
| Cron de monitores | `gh run list --workflow monitors.yml` |
| Descargas | `public/downloads/latest.yml` y `releases.json` |

Los errores se agrupan por huella (misma ruta y mismo mensaje) y se guardan sin
rutas ni correos. Si hay `SENTRY_DSN`, se envían también allí.

## Secretos

- `CRON_SECRET` (Vercel) y `ORYON_CRON_SECRET` (GitHub Actions): los dos sirven
  para autenticar los cron; al rotarlos, actualiza ambos.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: notificaciones push.
- `GMAIL_USER` + `GMAIL_APP_PASSWORD` (o `ORYON_SMTP_*`): correo real.
- `BLOB_READ_WRITE_TOKEN`: Vercel Blob (puede estar suspendido sin afectar).
- `ORYON_S3_*` u `ORYON_UPLOAD_*`: destino de los instaladores.
- `ORYON_DESKTOP_DAILY_BACKTESTS` y `ORYON_DESKTOP_DAILY_AI`: tope diario de la
  app de escritorio; sin definir no hay tope (`0` también lo desactiva).
- `ORYON_BETA_MODE`: en `1` (por defecto en escritorio) no se aplican los
  límites mensuales del plan porque no hay cobro disponible.
- `STRIPE_*`: solo cuando haya alta fiscal; en beta está bloqueado a propósito.

Nunca se pegan en el repositorio ni en un issue: van en `.env` local o en Vercel.

## Base de datos

- **Web**: `prisma/postgres/migrations` se aplica en el build (`npm run db:deploy`).
- **Local**: `prisma/migrations` (SQLite) con `npx prisma migrate deploy`.
- **Escritorio**: `desktop/app/prisma/template.db` se crea con `db push` y
  `desktop/schema-upgrade.cjs` añade a las bases existentes las tablas, columnas,
  índices y triggers que falten.
- Al añadir una migración SQLite con triggers o índices parciales:

```bash
node scripts/integrity-schema.mjs
```

`desktop/integrity-schema.cjs` se regenera también en cada build del escritorio;
si olvidas hacerlo a mano, el build lo corrige.

## Problemas comunes

| Síntoma | Causa y arreglo |
|---|---|
| `/api/monitors/run` o `/api/alerts/run` devuelven 401 | Falta `CRON_SECRET` o no coincide; el cron de GitHub usa `ORYON_CRON_SECRET`. |
| `/api/telegram/*` o `/api/live/bot` devuelven 404 en la web | Es intencionado: solo existen en la app de escritorio. |
| El instalador muestra SmartScreen | No hay certificado de firma; ver `firma-instalador.md`. |
| La subida del instalador falla | Blob suspendido o cuota; el script cae a GitHub. Ver `alojamiento-instaladores.md`. |
| El cron de alertas deja alertas sin comprobar | Se agotó el presupuesto (45 s); el resto va en la siguiente pasada (`remaining` en la respuesta). |
| Quedan procesos `python` del puente | Ya no: el puente vigila el PID de Oryon y se cierra solo. Si aparecen, son de una versión anterior. |
| La app pide contraseña y código al abrir | Tienes 2FA activo: el acceso directo se desactiva a propósito. Se cambia en `/cuenta` → *Seguridad*. |
| El E2E se queda en “Crear cuenta” | El aviso de cookies debe aceptarse antes; el test ya lo hace. |
| `npm run typecheck` falla por `.next/dev/...` | Restos de `next dev`: borra `.next/dev` y repite. |

## Comandos rápidos

```bash
npm run typecheck        # tipos
npm run lint             # eslint
npm test                 # 63 archivos, 335 tests
npm run test:e2e         # Playwright (flujo crítico)
npm run launch:check     # variables que faltan, sin mostrar secretos
npm run desktop:package  # instalador sin publicar
npm run desktop:release  # empaqueta y publica
npm run deploy           # npx vercel --prod
```
