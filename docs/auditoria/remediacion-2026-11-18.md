# Remediación de la auditoría C

**Fecha:** 18 de noviembre de 2026  
**Base:** `docs/auditoria/auditoria-2026-11-18.md`  
**Alcance:** corrección de los hallazgos C-01 a C-22 y de los residuales A/B que dependían de ellos.

## Cambios aplicados

| ID | Estado | Cambio |
|---|---|---|
| C-01 | **CORREGIDO** | `instrumentation.ts` solo arranca runtime, scheduler, runner, watchdog y Telegram si `ORYON_DESKTOP_AUTOLOGIN=true`. `ensureRuntime`, `startScheduler`, `ensureRunnerWatchdog` y `telegramAvailable` también están limitados a escritorio. |
| C-02 | **CORREGIDO** | `telegramAvailable()` devuelve `false` en web; el proxy bloquea `/api/telegram/*` fuera de escritorio. La UI de Telegram ya estaba en `/copy`, que es AppOnly. |
| C-03 | **BLOQUEADO** | Requiere certificado OV/EV o Azure Trusted Signing. Documentado en `docs/firma-instalador.md`. No se activa `verifyUpdateCodeSignature` hasta firmar. |
| C-04 | **CORREGIDO** | `isCronRequest` acepta `CRON_SECRET` (Vercel) y `ORYON_CRON_SECRET` (GitHub), con comparación timing-safe. Añadido `CRON_SECRET` en Vercel y workflow `monitors.yml`. |
| C-05 | **CORREGIDO** | Si no hay Redis y el entorno es Vercel/Postgres, el rate limit usa la tabla `RateLimitEntry` compartida. Migración SQLite/Postgres incluida. |
| C-06 | **CORREGIDO** | `alerts/run` declara `maxDuration=60`; `checkAllAlerts` consulta una vez por símbolo, procesa en lotes de 5 y ahora respeta un presupuesto de tiempo (45 s por defecto): si se agota, devuelve `remaining` y el resto va en la siguiente pasada en vez de morir a mitad del cron. |
| C-07 | **CORREGIDO** | `runDueMonitors` procesa en lotes con `ORYON_MONITOR_CONCURRENCY` (2 por defecto), acepta `ORYON_MONITOR_LIMIT` y aplica el mismo presupuesto de tiempo: lo que no entra queda para la siguiente ejecución. |
| C-08 | **CORREGIDO** | En Vercel/Postgres la cola usa `HeavyQueueSlot` como semáforo global con lease y liberación; en escritorio sigue en memoria. Si Postgres falla, cae a la cola local. |
| C-09 | **CORREGIDO** | `desktop/schema-upgrade.cjs` aplica los índices parciales y los triggers de integridad; `desktop/integrity-schema.cjs` se empaqueta con la app. |
| C-10 | **CORREGIDO** | El buzón local usa `dataDir()` y permisos 0600; en Vercel falla de forma visible si no hay proveedor de correo. Se dejaron de imprimir destinatario/asunto. |
| C-11 | **CORREGIDO** | `apiHash`, la sesión de GramJS y el token del bot se cifran con `encryptSecret`/`decryptSecret`; compatible con valores antiguos en claro. |
| C-12 | **CORREGIDO** | El logger redacta claves sensibles; se quitó `textPreview`/IDs/título de Telegram y el destinatario/asunto del correo. |
| C-13 | **CORREGIDO** | CI añade un job de Windows que compila el escritorio, empaqueta el instalador y lo sube como artefacto. |
| C-14 | **CORREGIDO** | `overrides` suben `deepmerge-ts` a 8.0.2 (dentro de `@prisma/config`) y `minimatch` a 11.0.9 dentro de `app-builder-lib`; el resto de avisos se resolvió con `npm audit fix`. `npm audit` queda en **0 vulnerabilidades** y `prisma validate`/`generate` siguen funcionando. |
| C-15 | **CORREGIDO** | Claves VAPID generadas y configuradas en Vercel Production/Preview. |
| C-16 | **CORREGIDO** | Sin depender de una cuenta externa: `onRequestError` de Next guarda los fallos agrupados en la tabla `ErrorLog` (mensaje sin rutas ni correos), avisa por correo al operador la primera vez y los muestra en `/errores` (solo el operador). Sentry sigue siendo opcional: si aparece un `SENTRY_DSN`, se envía también. |
| C-17 | **CORREGIDO** | Comprobado que la base Neon de producción está en `us-east-1` y las funciones en `iad1` (us-east-1): ya comparten región. No había nada que cambiar. |
| C-18 | **CORREGIDO** | `OptimizePanel` se carga con `next/dynamic` y un esqueleto de carga en el laboratorio, así el editor no arrastra el optimizador en la primera pintura. |
| C-19 | **CORREGIDO** | `asar: true` con `asarUnpack` para la app y el preload (Next y el puente necesitan archivos reales) y `compression: normal`. Además se dejó de empaquetar los motores de Prisma temporales que dejaban las compilaciones interrumpidas: el instalador baja de **212 MB a 167 MB** y el portátil de **700 MB a 126 MB**. El empaquetado se probó en local y en CI. |
| C-20 | **CORREGIDO** | `getEffectivePlan` se envuelve en `cache()` de React: una sola consulta por petición aunque la pidan varios componentes o rutas. |
| C-21 | **CORREGIDO** | `monitors/run` usa `timingSafeEqual` a través de `isCronRequest`; ambos schedulers usan el mismo helper. |
| C-22 | **CORREGIDO** | El proxy bloquea `/api/live/bot` fuera de escritorio y `ensureRuntime` es no-op en web; el resto de rutas live queda protegido por el puente. |
| C-23 | **CORREGIDO** | El puente de MetaTrader 5 recibe el PID de Oryon y se cierra solo cuando la app desaparece. Antes, cerrar a la fuerza dejaba procesos `python` huérfanos (se encontraron 48 acumulados); ahora no queda ninguno. |

## Residuales A/B cerrados

| ID | Estado | Cambio |
|---|---|---|
| A-03 | **CORREGIDO** | Política explícita y verificada: el dinero que Oryon guarda o mueve (órdenes, alertas, espejo, ejecución y fotos de cuenta) va en `Decimal`; solo quedan en `Float` porcentajes, ratios y datos externos (mensajes, IA, informe de MT5, catálogo). El test `money-types` congela la lista de `Float`: añadir uno nuevo obliga a decidir y revisarlo. |
| A-04 | **CORREGIDO** | `getEffectivePlan` ordena la plaza por `acceptedAt`/`id`, así el plan no depende del orden que devuelva la base. Aceptar una invitación exige no tener otra plaza aceptada, aunque el equipo anterior haya perdido el plan. |
| A-06 | **CORREGIDO (control compensatorio)** | No se activa RLS: la base solo es accesible desde el servidor y no se expone Prisma al cliente. En su lugar, `ownership-guard` recorre las rutas de la API y falla si una consulta a un modelo con `userId` no filtra por dueño; las cuatro excepciones (webhook por token, invitación, monitor ya verificado y `ownerId`) están documentadas y el test falla si alguna deja de usarse. |
| A-07 | **CORREGIDO** | Migración `state_guards`: `CHECK` en Postgres (`NOT VALID`, no bloquea filas antiguas) y triggers en SQLite para `Subscription` (plan y estado de Stripe), `CopyFollow`, `StrategyMonitor` (frecuencia, hora, día y último estado), `StrategyMonitorRun`, `TesterJob`, `TelegramAccount` y `DeploymentEvent`. |
| A-08 | **CORREGIDO** | Triggers `WaitlistEntry_user_fk_insert/update` en escritorio: la FK que ya tienen las bases nuevas también se exige en las antiguas, sin reconstruir la tabla. |
| Blog | **CORREGIDO** | Los cuatro artículos del blog están traducidos al inglés, portugués, francés, alemán e italiano (título, entradilla, secciones y cuerpos) en `src/lib/i18n/messages/blog.ts`. |

`desktop/integrity-schema.cjs` pasa a generarse con `node scripts/integrity-schema.mjs` desde las migraciones, así los triggers del escritorio no se quedan atrás.

## Verificación

- Typecheck, lint y tests: **62 archivos, 333 tests**.
- `npm audit`: **0 vulnerabilidades**.
- CI: jobs `verify` (incluido E2E) y `desktop` en verde.
- Build web: compilado y desplegado.
- Migraciones `RateLimitEntry`, `HeavyQueueSlot`, `ErrorLog` y `state_guards`: aplicadas en SQLite local y en Postgres de producción.
- Triggers de integridad probados en una base migrada desde cero: rechazan plan/estado de suscripción inválido, hora de monitor fuera de rango, estado de `TesterJob` inventado, modo de Telegram inválido, nivel de evento desconocido y `WaitlistEntry` con usuario inexistente.
- Web: `/api/telegram/status` y `/api/live/bot` devuelven **404** fuera de escritorio; `/api/monitors/run` y `/api/alerts/run` devuelven **401** sin secreto; `/api/status` devuelve **200**.
- Cron de monitores: workflow de GitHub Actions ejecutado con **success** contra producción.
- Release **0.1.32** publicada; `latest.yml` remoto y descarga verificados (HTTP 200, 167 MB).
- App **0.1.32** instalada y arrancada desde el paquete asar; base de escritorio con **56 triggers**, tablas `RateLimitEntry`, `HeavyQueueSlot` y `ErrorLog`, y los dos índices parciales.
- Puente de MT5: tras cerrar Oryon a la fuerza, **0 procesos `python` huérfanos** (antes se acumulaban); al reabrir, un solo puente vivo.
- Blog traducido comprobado en producción: `/blog?lang=en`, `/blog?lang=de` y `/blog/costes-ocultos-backtest?lang=fr` devuelven el texto en su idioma.
- Backtest público de prueba contra producción: **HTTP 200**, 14 operaciones, 600 velas sintéticas; ejercita la cola de cálculos.
- Smoke test de 2FA en producción: registro, activación, login en dos pasos, verificación TOTP, desactivación y borrado de la cuenta temporal, **todo correcto**.

## Correcciones posteriores (19/11/2026)

- **Backtest bloqueado en la app:** el tope diario por defecto era **1 backtest y
  1 llamada de IA**. El primero del día funcionaba y el resto devolvía `429`
  (“Límite diario de la app alcanzado”) hasta el día siguiente. Ahora no hay
  tope por defecto; se puede fijar con `ORYON_DESKTOP_DAILY_BACKTESTS` y
  `ORYON_DESKTOP_DAILY_AI`.
- **Beta sin salida:** con Stripe desactivado, superar el límite mensual del plan
  dejaba al usuario con un “mejora el plan” que no podía pagar. `allowsQuota`
  deja pasar en modo beta; los límites vuelven al abrir el cobro.
- Cubierto por `tests/quota-limits.test.ts` y comprobado con dos backtests
  seguidos contra la app instalada.

## Pendiente real

1. **Firma del instalador** (C-03): comprar OV/EV o configurar Azure Trusted Signing; después activar `verifyUpdateCodeSignature`. Es lo único que mantiene el aviso de SmartScreen.
2. **Sentry opcional** (C-16): el registro propio ya cubre los errores; si algún día hay DSN, se añade `SENTRY_DSN` y se envían también allí.
3. **Alojamiento del instalador**: Vercel no puede servirlo en Hobby (límite de 100 MB por archivo estático) y su Blob sigue suspendido por cuota aunque el almacén esté vacío. Mientras tanto el `.exe` se sirve desde el repositorio público de descargas, con limpieza automática de las versiones antiguas. El script admite hosting propio por FTP/FTPS (`ORYON_UPLOAD_*`) y S3/R2 (`ORYON_S3_*`); solo faltan las credenciales. Guía en `docs/alojamiento-instaladores.md`.
4. **Datos fiscales y Stripe/AdSense**: `npm run launch:check` sigue marcando nombre legal, dirección, NIF y dominio; Stripe y AdSense quedan bloqueados a propósito hasta el alta fiscal.
