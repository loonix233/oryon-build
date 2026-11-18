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
| C-06 | **MEJORADO** | `alerts/run` declara `maxDuration=60`; `checkAllAlerts` consulta una vez por símbolo y procesa en lotes de 5. |
| C-07 | **MEJORADO** | `runDueMonitors` procesa en lotes con `ORYON_MONITOR_CONCURRENCY` (por defecto 2). |
| C-08 | **CORREGIDO** | En Vercel/Postgres la cola usa `HeavyQueueSlot` como semáforo global con lease y liberación; en escritorio sigue en memoria. Si Postgres falla, cae a la cola local. |
| C-09 | **CORREGIDO** | `desktop/schema-upgrade.cjs` aplica los 2 índices parciales y los 40 triggers de integridad; `desktop/integrity-schema.cjs` se empaqueta con la app. |
| C-10 | **CORREGIDO** | El buzón local usa `dataDir()` y permisos 0600; en Vercel falla de forma visible si no hay proveedor de correo. Se dejaron de imprimir destinatario/asunto. |
| C-11 | **CORREGIDO** | `apiHash`, la sesión de GramJS y el token del bot se cifran con `encryptSecret`/`decryptSecret`; compatible con valores antiguos en claro. |
| C-12 | **CORREGIDO** | El logger redacta claves sensibles; se quitó `textPreview`/IDs/título de Telegram y el destinatario/asunto del correo. |
| C-13 | **CORREGIDO** | CI añade un job de Windows que compila el escritorio, empaqueta el instalador y lo sube como artefacto. |
| C-14 | **PARCIAL** | No hay versión parcheada de `picomatch` (4.0.7 es la última y sigue afectada); `deepmerge-ts` requeriría Prisma 7. Se documenta como riesgo upstream. |
| C-15 | **CORREGIDO** | Claves VAPID generadas y configuradas en Vercel Production/Preview. |
| C-16 | **PENDIENTE** | No hay DSN de Sentry/GlitchTip; requiere cuenta externa. |
| C-17 | **PENDIENTE** | No se cambió la región de Vercel para no aumentar la latencia contra la base de datos. |
| C-18 | **MEJORADO** | `OptimizePanel` se carga con `next/dynamic` en el laboratorio. |
| C-19 | **PARCIAL** | `asar: false` y `compression: store` siguen igual; cambiarlos requiere probar el arranque del servidor empaquetado y no sustituyen a la firma. |
| C-20 | **PENDIENTE** | `getEffectivePlan` sigue sin memoizar; impacto bajo. |
| C-21 | **CORREGIDO** | `monitors/run` usa `timingSafeEqual` a través de `isCronRequest`; ambos schedulers usan el mismo helper. |
| C-22 | **CORREGIDO** | El proxy bloquea `/api/live/bot` fuera de escritorio y `ensureRuntime` es no-op en web; el resto de rutas live queda protegido por el puente. |

## Verificación

- Typecheck, lint y tests: **59 archivos, 326 tests**.
- CI: jobs `verify` (incluido E2E) y `desktop` en verde.
- Build web: compilado y desplegado.
- Migración `RateLimitEntry`: aplicada en SQLite local y en Postgres de producción.
- Web: `/api/telegram/status` y `/api/live/bot` devuelven **404** fuera de escritorio; `/api/monitors/run` y `/api/alerts/run` devuelven **401** sin secreto; `/api/status` devuelve **200**.
- Cron de monitores: workflow de GitHub Actions ejecutado con **success** contra producción.
- Release **0.1.30** publicada (Vercel Blob lleno; instalador servido desde el repositorio público de descargas como respaldo); `latest.yml` remoto y descarga verificados (HTTP 200).
- App **0.1.30** instalada y arrancada; base de escritorio con **40 triggers**, tablas `RateLimitEntry` y `HeavyQueueSlot`, y los dos índices parciales.
- Migración `HeavyQueueSlot` aplicada en Postgres de producción.
- Backtest público de prueba contra producción: **HTTP 200**, 14 operaciones, 600 velas sintéticas; ejercita la cola de cálculos.
- Smoke test de 2FA en producción: registro, activación, login en dos pasos, verificación TOTP, desactivación y borrado de la cuenta temporal, **todo correcto**.

## Pendiente real

1. **Firma del instalador** (C-03): comprar OV/EV o configurar Azure Trusted Signing; después activar `verifyUpdateCodeSignature`.
2. **Sentry** (C-16) y región (C-17), cuando haya cuenta/decisión.
3. **Dependencias upstream** (C-14): `picomatch` sin parche y `deepmerge-ts`/Prisma 7.
4. **asar/compression** (C-19): probar `asar: true` con `asarUnpack` antes de cambiar.
5. **Caché de `getEffectivePlan`** (C-20): memoización por petición; impacto bajo.
5. **asar/compression** (C-19): probar un empaquetado con `asar: true` y `asarUnpack` antes de cambiar.
