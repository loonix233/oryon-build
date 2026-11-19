# Auditoría consolidada de Oryon

**Fecha:** 18 de noviembre de 2026  
**Alcance:** Sesión A (arquitectura y base de datos), Sesión B (autenticación y funcionalidades) y Sesión C (aplicaciones, infraestructura y rendimiento).  
**Modo:** auditoría de solo lectura del código. El informe se escribe en `docs/auditoria/` por petición expresa; no se modificó código de la aplicación durante la auditoría.  
**Estado:** consolidado posterior a la remediación de los hallazgos A/B. La Sesión C es nueva y sus hallazgos no están corregidos todavía.

> **Aviso (19/11/2026):** este documento es la foto del 18/11 y se conserva como
> evidencia. El estado actual de cada hallazgo, con lo corregido y lo que sigue
> bloqueado, está en [`remediacion-2026-11-18.md`](remediacion-2026-11-18.md).
> Los hallazgos C están cerrados salvo C-03 (firma del instalador).

---

## 1. Resumen ejecutivo

- Aplicación **App Router pura** con Next.js **16.4.6**, React **19.3.0**, TypeScript y Prisma **6.19.3**; SQLite en local/escritorio y Postgres en Vercel.
- **41 modelos**, 51 relaciones, 115 Route Handlers y 0 Server Actions. La arquitectura web está separada de la ejecución local por el puente de MetaTrader 5 y el runner.
- La remediación A/B está en gran parte aplicada: SSRF, 2FA, importes `Decimal`, restricciones de integridad, límites de riesgo, idempotencia de Telegram y cron de alertas.
- **Riesgo principal nuevo:** `src/instrumentation.ts` arranca el runtime en vivo, el scheduler, el runner remoto y Telegram en **cualquier** proceso Node, incluido Vercel. En producción no está definido `ORYON_DISABLE_RUNTIME`.
- **Segundo riesgo:** el cron diario de monitores de Vercel no puede autenticarse porque falta `CRON_SECRET`; solo existe `ORYON_CRON_SECRET`.
- **Tercer riesgo:** los límites de autenticación y de cálculo caen a memoria por instancia porque no hay Redis/KV configurado en producción.
- **Cuarto riesgo:** los instaladores de escritorio no están firmados (`verifyUpdateCodeSignature: false`) y el `asar` está desactivado, así que la integridad de la actualización depende solo del manifiesto y del Blob.
- Hay 10 vulnerabilidades **high** reportadas por `npm audit --omit=dev`, varias en dependencias transitivas de build (Prisma/rollup/picomatch/vite) que deben revisarse.
- Prioridad inmediata: aislar el runtime de Vercel, corregir el cron de monitores, activar Redis, firmar las actualizaciones y separar Telegram del entorno web.

---

## 2. Arquitectura actual

- **Router:** App Router, sin `pages/`, sin Server Actions. Todas las mutaciones pasan por Route Handlers.
- **Entrada:** `src/proxy.ts` comprueba cookie de sesión, rutas públicas y `Origin` en mutaciones; añade CSP, HSTS y `Cache-Control: no-store` a las API.
- **Web:** Next.js en Vercel; Postgres generado desde `prisma/schema.prisma` con `scripts/prisma-env.mjs`.
- **Escritorio:** Electron 45.1.0 arranca el servidor Next compilado en `127.0.0.1`, con SQLite en `%APPDATA%/Oryon/oryon.db`. El puente de MT5 corre en `127.0.0.1` con token.
- **Ejecución:** el PC ejecuta los bots y el runtime; la web configura y muestra el estado. El runner remoto pregunta a la web cada 20 s.
- **Migraciones:** 18 migraciones SQLite y 19 Postgres tras esta fase. La tercera vía de escritorio sigue siendo `desktop/schema-upgrade.cjs` sobre `template.db`.
- **Estado en memoria:** rate limits locales, cola de cálculos, runtime de despliegues, Telegram y watchdog. Es válido en escritorio; no es fiable en serverless.

---

## 3. Tecnologías detectadas

| Categoría | Tecnología | Versión |
|---|---|---:|
| Framework | Next.js | 16.4.6 |
| UI | React / React DOM | 19.3.0 |
| Lenguaje | TypeScript | 5.9.3 instalado |
| Router | App Router | — |
| API | Route Handlers | 115 archivos `route.ts` |
| Estilos | Tailwind CSS | 4.3.3 instalado |
| ORM | Prisma / Prisma Client | 6.19.3 |
| Base local | SQLite | — |
| Base producción | PostgreSQL | Generado para Vercel |
| Validación | Zod | 4.6.7 |
| Escritorio | Electron / electron-builder | 45.1.0 / 26.18.0 |
| Pagos | Stripe REST (sin SDK) | — |
| Autenticación | Sesiones en BD + scrypt + TOTP | — |
| i18n | Diccionarios propios, 6 idiomas | — |
| Caché/PPR | `cacheComponents`, `partialPrefetching` | — |
| Middleware | `src/proxy.ts` | — |

---

## 4. Funcionalidades (Sesión B, estado actual)

| Funcionalidad | Estado | Observación |
|---|---|---|
| Dashboard | **TERMINADA (solo app)** | La web muestra `AppOnlySection`; la app usa el puente MT5. |
| Watchlist | **PARCIAL** | Cotizaciones reales, lista en `localStorage`; no se sincroniza por cuenta. |
| Alertas | **PARCIAL** | Correo y comprobación manual; GitHub Action cada 5 min; el cron de Vercel no se autentica. |
| Copy Trading | **PARCIAL** | Catálogo, seguimiento, riesgo y espejo; sin API directa de bróker. |
| Telegram | **PARCIAL** | GramJS real en escritorio; en web el estado/sesión no es persistente. |
| Piloto automático | **PARCIAL** | Configuración remota y ejecución en el PC; el runtime también arranca en Vercel. |
| Laboratorio | **TERMINADA** | Editor, backtest, robustez y optimización. |
| Estrategias | **TERMINADA** | Guardar, importar, exportar, comparar y publicar. |
| Posiciones abiertas | **PARCIAL** | Depende de MT5 y del runner; la web solo muestra estado remoto. |
| Suscripciones | **PARCIAL** | Planes y equipo completos; Stripe live no verificado. |
| Pagos | **PARCIAL** | Checkout, portal y webhook firmado; modo live/test no comprobado. |
| Notificaciones | **PARCIAL** | Email, Telegram, webhook y Web Push; faltan VAPID en Vercel y Sentry. |

---

## 5. Aplicaciones (Sesión C)

| Plataforma | Estado | Evidencia |
|---|---|---|
| Web responsive | **Implementada** | 179 usos de `sm:`, 42 de `lg:`, 18 de `md:`; menú móvil en `src/components/Nav.tsx:147`; `viewport` en `src/app/layout.tsx:32`. |
| PWA | **Implementada** | `src/app/manifest.ts`, `public/sw.js`, `PwaRegister`, iconos 192/512/maskable, fallback `/offline`. |
| App móvil nativa | **No existe** | No hay React Native, Expo, Capacitor, Flutter ni carpeta `mobile/`. La PWA cubre el móvil. |
| Escritorio | **Implementado** | Electron con `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` y `preload.cjs` mínimo (`desktop/main.cjs:931-936`). |
| Instaladores | **Implementados** | NSIS y portable x64 (`electron-builder.yml`), `latest.yml`, Vercel Blob y feed `https://oryon-six.vercel.app/downloads`. |
| Virtual Office | **Separada** | App Vite en `virtual-office/`; no forma parte del bundle de Next ni del instalador principal. |

**Positivo:** el service worker tiene manejador `fetch`, no cachea API, usa network-first para estáticos y sirve `/offline`; el manifest y los iconos son correctos; el instalador comprueba SHA-512 de `latest.yml`.

---

## 6. Infraestructura (Sesión C)

### Hosting y CI/CD

- **Vercel** con `vercel.json` que agenda `/api/monitors/run` a las 06:00 y `/api/alerts/run` a las 07:00.
- **CI:** `.github/workflows/ci.yml` en Ubuntu con typecheck, lint, tests, build y E2E.
- **No hay job de Windows** que compile el escritorio, ejecute `electron-builder` o valide el instalador.
- **No hay workflow de despliegue manual:** Vercel despliega al hacer push a `main`; las migraciones se aplican en el build.
- **GitHub Action de alertas:** `price-alerts.yml` cada 5 minutos contra el alias con `ORYON_CRON_SECRET`.

### Variables de entorno (solo nombres)

| Grupo | Variables principales |
|---|---|
| Base de datos | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_*`, `PG*`, `NEON_*` |
| Auth/sesión | `ORYON_SECRET`, `ORYON_COOKIE_SECURE`, `ORYON_ALLOWED_EMAIL`, `ORYON_SINGLE_USER`, `ORYON_DEV_BYPASS` |
| Pagos | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`, `STRIPE_AUTOMATIC_TAX`, `ORYON_BETA_MODE` |
| Correo | `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `ORYON_SMTP_*`, `ORYON_MAIL_FROM`, `ORYON_CONTACT_TO`, `RESEND_API_KEY`, `ORYON_APP_URL` |
| IA | `ORYON_AI_*`, `ORYON_OFFICE_*` |
| Telegram | Sin variables de API: `api_id`/`api_hash` los introduce el usuario y se guardan en BD |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Rate limit compartido | `UPSTASH_REDIS_REST_URL/TOKEN`, `KV_REST_API_URL/TOKEN` |
| Observabilidad | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_*` |
| Cola pesada | `ORYON_HEAVY_CONCURRENCY`, `ORYON_HEAVY_QUEUE_MAX`, `ORYON_HEAVY_QUEUE_TIMEOUT_MS` |
| Escritorio | `ORYON_DESKTOP_*`, `ORYON_BRIDGE_*`, `ORYON_RUNNER_*` |
| Cron | `ORYON_CRON_SECRET`, `CRON_SECRET` |
| Crash/ads/legal | `ORYON_CRASH_SUBMIT_URL`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `ORYON_LEGAL_*` |

**Producción (nombres observados):** hay `ORYON_CRON_SECRET`, `ORYON_SECRET`, `ORYON_APP_URL`, `ORYON_RUNNER_TOKEN`, `STRIPE_*`, `GMAIL_*`, `RESEND_API_KEY`, `BLOB_READ_WRITE_TOKEN` y las de base de datos. **No aparecen** `CRON_SECRET`, `ORYON_DISABLE_RUNTIME`, `UPSTASH_*`/`KV_*`, `VAPID_*`, `SENTRY_DSN` ni `NEXT_PUBLIC_ADSENSE_CLIENT`.

### Servicios externos

Stripe, Gmail/SMTP/Resend, Telegram (GramJS y Bot API), proveedores de IA compatibles con OpenAI/Anthropic/Gemini, Binance/Kraken/Yahoo para cotizaciones, Web Push, Sentry/GlitchTip, Vercel Blob, Upstash/KV (previsto), TradingView webhooks, Binance/Bybit/cTrader y el puente local de MetaTrader 5.

### Almacenamiento y correo

- **Postgres** en Vercel; **SQLite** en escritorio; **Vercel Blob** para instaladores; **Sistema de archivos local** para `template.db`, sesión de Telegram, token del bot, backups, `vapid.json` y `.mail-outbox.jsonl`.
- **Correo:** SMTP/Gmail/Resend; si no hay proveedor, el mensaje se escribe en `.mail-outbox.jsonl` del `cwd` y se imprime un resumen en consola. En Vercel el `cwd` puede ser de solo lectura.
- **Backups:** el escritorio usa `VACUUM INTO` y restauración validada (`desktop/main.cjs:399-460`). No hay estrategia de backup de Postgres documentada en el repositorio.

### Logs y monitorización

- `installStructuredConsole` convierte `console.*` en JSON; los errores se envían a Sentry si hay DSN.
- **No hay redacción** de tokens, correos, IDs de Telegram ni textos. `client.ts:615-625` registra `textPreview`, `chatId`, `chatTitle`, `senderId`; `mailer.ts:157-168` registra destinatario y asunto.
- Sin `SENTRY_DSN` en producción no hay captura remota; solo logs de Vercel.
- `/api/status` existe para estado público; no hay alertas de caída propias.

### Límites de escalabilidad

- Rate limit compartido solo si hay Redis/KV; en producción no está configurado, así que cae a memoria por instancia.
- Cola de cálculos pesados en memoria por instancia; no hay BullMQ/Redis.
- Runtime de despliegues, Telegram y watchdog con `setInterval` en el proceso; no son durables en serverless.
- Cron de monitores/alerta con límites de tiempo y ejecución secuencial.
- Sin región de Vercel configurada; el build se ejecuta en `iad1`.

---

## 7. Rendimiento (Sesión C)

- **Positivo:** caché de cotizaciones de 4 s con `Promise.all` (`src/lib/dashboard/quotes.ts:25-26,210-243`); caché en memoria + `Dataset` para velas (`src/lib/market/data.ts:34-90`); biblioteca limitada y con `Cache-Control` (`src/app/api/library/route.ts:27-48`); diario limitado a 200; monitores limitados a 25; sitemap limitado a 1.000 shares.
- **Componentes pesados:** `StrategyLab.tsx` 91 KB, `OptimizePanel.tsx` 58 KB, `TelegramPanel.tsx` 31 KB, `AiSettingsPanel.tsx` 30 KB, `PortfolioLab.tsx` 30 KB, `BotPanel.tsx` 26 KB. No hay `next/dynamic` en el repositorio, así que se cargan al entrar en su ruta.
- **Consultas secuenciales:** `checkAllAlerts` recorre hasta 500 alertas y llama a `checkOne` una a una (`price-alerts.ts:381-405`); `runDueMonitors` recorre hasta 100 monitores y ejecuta backtest de cada uno (`monitors/runner.ts:315-330`).
- **Consultas potencialmente grandes:** `listPriceAlerts` no tiene `take`; los históricos de alertas pueden crecer. `getEffectivePlan` se llama en varias rutas y no está memoizado.
- **PWA:** service worker correcto; no cachea API; no hay problema de rendimiento relevante.
- **Instalador:** 202 MB por `compression: store` y `asar: false`; la descarga y la instalación son más lentas de lo necesario.

---

## 8. Hallazgos A y B: estado actual

Las rutas y líneas son las de la auditoría original; pueden haberse desplazado tras la remediación.

| ID | Sev. original | Área | Hallazgo | Estado actual | Nota |
|---|---|---|---|---|---|
| A-01 | ALTA | Migraciones | Tres vías de evolución (SQLite, Postgres, escritorio) | **PARCIAL** | 18/19 migraciones alineadas para 2FA, Decimal e integridad; escritorio sigue con `schema-upgrade` y sin triggers. |
| A-02 | MEDIA | Migraciones | Baseline P3005 automático | **MITIGADO** | Ahora exige `ORYON_ALLOW_DB_BASELINE=true`. |
| A-03 | MEDIA | Datos | `Float` en saldos, PnL y precios | **PARCIAL** | Núcleo monetario en `Decimal`; métricas, configuración y datos externos siguen en `Float`. |
| A-04 | MEDIA | Equipo | Plaza de equipo huérfana o ambigua | **PARCIAL** | Índice parcial `(ownerId,userId)`, limpieza al borrar cuenta; `getEffectivePlan` sigue con `findFirst` sin orden y se permite pertenecer a varios equipos. |
| A-05 | MEDIA | Despliegue | Build SQLite en Vercel | **MITIGADO** | El build falla si `DATABASE_URL` no es Postgres. |
| A-06 | BAJA | Permisos | Sin RBAC/RLS | **PARCIAL** | No hay RLS; el aislamiento depende del filtro `userId` en cada consulta. B no encontró IDOR en la muestra. |
| A-07 | BAJA | Integridad | Estados como `String` sin enum/CHECK | **PARCIAL** | CHECK/triggers en tablas críticas; otras cadenas siguen libres; escritorio no aplica triggers. |
| A-08 | BAJA | Integridad | `WaitlistEntry.userId` sin FK | **PARCIAL** | FK añadida en Postgres y SQLite; bases de escritorio antiguas no la reciben. |
| B-01 | ALTA | SSRF | URL de IA/webhook sin restricción | **MITIGADO** | `src/lib/security/url-safety.ts` bloquea loopback, rangos privados, link-local y metadatos; escritorio permite local. Tests en `tests/url-safety.test.ts`. |
| B-02 | ALTA | Idempotencia | `Set` en memoria y ticket sin unicidad | **PARCIAL** | `Signal` se reserva antes de parsear/ejecutar; índice único parcial de ticket en web. Escritorio no tiene el índice. |
| B-03 | MEDIA | Alertas | Sin cron de alertas | **PARCIAL** | `vercel.json` y GitHub Action añadidos; el cron de Vercel no se autentica (C-04). |
| B-04 | MEDIA | Auth | Sin 2FA | **MITIGADO** | TOTP + códigos de recuperación, login en dos pasos, panel y límites. Smoke test real en producción correcto. |
| B-05 | MEDIA | Riesgo | Límites de 100 % | **MITIGADO** | Topes de 5 % por operación y 20 % diario. |
| B-06 | MEDIA | Dependencias | Next desactualizado | **MITIGADO** | Next 16.4.6; quedan 10 altas transitivas de `npm audit` (C-14). |
| B-07 | BAJA | CSP/XSS | `unsafe-inline` | **NO MITIGADO** | Se mantiene por el script de tema y PPR; no hay HTML de usuario sin escapar. |
| B-08 | BAJA | Secretos | Query y comparación no timing-safe | **PARCIAL** | Alertas usa `timingSafeEqual`; monitores sigue con `===` y acepta `x-oryon-cron`. |
| B-09 | BAJA | Logs/PII | IDs y títulos de Telegram | **PARCIAL** | Se quitaron varios; `client.ts:615-625` sigue registrando `textPreview`, IDs y título. |
| B-10 | BAJA | Registro | Enumeración de correos | **NO MITIGADO** | El registro devuelve 409 si el correo existe. |
| B-11 | BAJA | Integridad | TOCTOU en escrituras | **MITIGADO** | Integraciones y alertas usan `updateMany`/`deleteMany` con `userId`. |

---

## 9. Hallazgos nuevos de la Sesión C

| ID | Severidad | Área | Descripción | Evidencia | Impacto |
|---|---|---|---|---|---|
| **C-01** | **CRÍTICA** | Runtime / Vercel | `instrumentation.ts` arranca runtime en vivo, scheduler, runner remoto, watchdog y Telegram en cualquier proceso Node, incluido Vercel. No hay comprobación de escritorio y `ORYON_DISABLE_RUNTIME` no está definido en producción. | `src/instrumentation.ts:26-45`; `src/lib/live/runtime.ts:1356-1402`; `src/lib/runner/watchdog.ts:83-93`; `src/lib/telegram/client.ts:121-123,332-367`; `src/lib/telegram/bot.ts:462-486`; `vercel env ls production` sin `ORYON_DISABLE_RUNTIME`. | Cada instancia serverless puede iniciar timers para despliegues `running` de cualquier usuario, intentar hablar con un puente MT5 local inexistente, duplicar ciclos entre instancias y arrancar Telegram. Puede corromper estado de ejecución y consumir CPU. |
| **C-02** | **ALTA** | Telegram / Web | `telegramAvailable()` devuelve `true` siempre. El login guarda estado en memoria y la sesión en `dataDir()/telegram-session.txt`, que en Vercel es efímero y no compartido. Las rutas `/api/telegram/*` no exigen escritorio. | `src/lib/telegram/client.ts:45-59,121-123,332-367`; `src/lib/runner/device.ts:20-24`; `src/app/api/telegram/login/start/route.ts:19`; `src/app/api/telegram/*`. | El usuario puede iniciar sesión en web y perderla al cambiar de instancia; o ver estados inconsistentes. En un despliegue con archivo de sesión, el `findFirst` global podría conectar la cuenta de otro usuario. |
| **C-03** | **ALTA** | Escritorio / Updates | `verifyUpdateCodeSignature: false` y `asar: false`. Las actualizaciones no se comprueban criptográficamente y la app empaquetada es fácil de modificar. | `electron-builder.yml:47,75`; `desktop/main.cjs:1045-1049`. | Si el Blob o `latest.yml` se comprometen, un atacante puede servir una actualización con el SHA-512 correcto y ejecutarla; también se puede alterar `resources/app` localmente. |
| **C-04** | **ALTA** | Cron / Monitores | Vercel Cron usa `CRON_SECRET`, pero en producción solo está `ORYON_CRON_SECRET`. La ruta exige `Authorization: Bearer`. El cron diario de monitores no se autentica. | `vercel.json`; `src/app/api/monitors/run/route.ts:6-22`; `src/app/api/alerts/run/route.ts:4-19`; `vercel env ls production` sin `CRON_SECRET`. | Los monitores no se ejecutan solos; las alertas dependen del GitHub Action, no del cron de Vercel. |
| **C-05** | **ALTA** | Rate limit | Sin Redis/KV en producción, todos los límites caen a memoria por instancia. | `src/lib/rate-limit.ts:11-28,58-70`; `hasSharedRateLimit`; `vercel env ls` sin `UPSTASH_*`/`KV_*`. | Un atacante puede repartir intentos entre instancias y saltarse límites de login, registro, contacto y cálculo. |
| **C-06** | MEDIA | Alertas | `checkAllAlerts` recorre hasta 500 alertas secuencialmente; cada una puede hacer una consulta de cotización con timeout de 8 s y enviar correo. La ruta no declara `maxDuration`. | `src/app/api/alerts/run/route.ts`; `src/lib/alerts/price-alerts.ts:272-320,381-405`; `src/lib/dashboard/quotes.ts:38,85,128,168`. | El cron puede superar el tiempo máximo de Vercel y dejar alertas sin comprobar. |
| **C-07** | MEDIA | Monitores | `runDueMonitors` ejecuta hasta 100 monitores en serie y cada uno carga velas y backtest. `maxDuration=60`. | `src/app/api/monitors/run/route.ts:7`; `src/lib/monitors/runner.ts:315-330,131-143`. | Un lote grande puede agotar los 60 s y dejar monitores a medias. |
| **C-08** | MEDIA | Cola de cálculos | La cola es en memoria por proceso; no hay límite global. Backtest, optimize y walkforward son públicos con rate limit por IP. | `src/lib/jobs/heavy-queue.ts:9-12,108-112`; `src/app/api/backtest/route.ts:82`; `src/app/api/optimize/route.ts:16`; `src/app/api/walkforward/route.ts:17`. | Con varias instancias se multiplica el consumo de CPU; riesgo de coste y de agotar la cuota. |
| **C-09** | MEDIA | Integridad escritorio | `schema-upgrade.cjs` copia columnas/tablas del `template.db` creado con `db push`, pero no crea los triggers ni los índices parciales de la migración de integridad. | `desktop/schema-upgrade.cjs:62,126-131`; `scripts/desktop-build.mjs:97-104`; `prisma/migrations/20261117140000_integrity_constraints/migration.sql` (43 triggers/índices). | El escritorio acepta estados/importes inválidos y tickets duplicados que la web rechaza; divergencia de comportamiento. |
| **C-10** | MEDIA | Correo | Si no hay SMTP/Resend, `sendEmail` escribe el mensaje completo, incluidos enlaces con tokens, en `.mail-outbox.jsonl` del `cwd`. En la app empaquetada el `cwd` puede ser de solo lectura; en Vercel también. | `src/lib/email/mailer.ts:28-31,155-171`; `debugLink` 183-189. | Los correos de verificación/recuperación pueden perderse silenciosamente o dejar tokens en un archivo local. |
| **C-11** | MEDIA | Credenciales Telegram | `TelegramAccount.apiHash` se guarda en claro y la sesión completa en `telegram-session.txt` con `mode 0600` (Windows no siempre lo aplica). | `prisma/schema.prisma:617`; `src/lib/telegram/client.ts:45-59,212-214`; `src/lib/telegram/bot.ts:77-90`. | Un malware local o una copia de `%APPDATA%` puede suplantar la cuenta de Telegram. |
| **C-12** | MEDIA | Logs/PII | El logger estructurado no redacta. `client.ts` registra `textPreview`, `chatId`, `chatTitle`, `senderId`; `mailer.ts` registra destinatario y asunto. | `src/lib/observability/logger.ts` (sin redacción); `src/lib/telegram/client.ts:615-625`; `src/lib/email/mailer.ts:157-168`. | Datos personales y contenido de mensajes en logs de Vercel. |
| **C-13** | MEDIA | CI/CD | El CI solo corre en Ubuntu; no compila el escritorio, no ejecuta `electron-builder` y no valida el instalador. | `.github/workflows/ci.yml` (`runs-on: ubuntu-latest`); no hay job Windows. | Regresiones de `main.cjs`, `schema-upgrade`, Electron o instalador llegan a release sin cobertura. |
| **C-14** | MEDIA | Dependencias | `npm audit --omit=dev` reporta 10 altas: `@prisma/config`/`deepmerge-ts`, `@sentry/nextjs`/`@rollup/plugin-commonjs`/`picomatch`, `vite`, `tinyglobby`, `fdir`. | Salida de `npm audit --omit=dev`. | ReDoS/stack exhaustion en dependencias transitivas; parte es build-time, pero hay que confirmar exposición y actualizar. |
| **C-15** | MEDIA | Push | No hay `VAPID_*` en producción. `web-push` puede generar claves locales, pero en Vercel no son persistentes. | `src/lib/notifications/push.ts:12-31`; `vercel env ls` sin `VAPID_*`. | Las suscripciones push no funcionan de forma fiable en la web. |
| **C-16** | BAJA | Observabilidad | No hay `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN` en producción. | `vercel env ls`; `src/instrumentation-client.ts`; `logger.ts`. | Sin captura remota de errores; solo logs de Vercel. |
| **C-17** | BAJA | Latencia | No hay región configurada en `vercel.json`; el build usa `iad1`. | `vercel.json`; log de despliegue. | Latencia adicional para usuarios en España. |
| **C-18** | BAJA | Bundle cliente | Componentes pesados sin `next/dynamic`: `StrategyLab` 91 KB, `OptimizePanel` 58 KB, `TelegramPanel` 31 KB, etc. | Tamaños en `src/components`; no hay `next/dynamic` en `src/`. | Más JS/hidratación en `/lab`, `/copy`, `/cartera`, `/bot`. |
| **C-19** | BAJA | Instalador | `compression: store` y `asar: false` producen un instalador de ~202 MB y muchos archivos. | `electron-builder.yml:47,58-60`; logs de release. | Descarga/instalación más lentas y app más fácil de inspeccionar/modificar. |
| **C-20** | BAJA | DB | `getEffectivePlan` no está memoizado; varias rutas lo llaman por petición. | `src/lib/billing/subscription.ts:19-80`; llamadas en billing/access/quota. | Consultas repetidas innecesarias. |
| **C-21** | BAJA | Auth cron | `monitors/run` compara el secreto con `===` y acepta `x-oryon-cron`; `alerts/run` usa `timingSafeEqual` y no acepta ese header. | `src/app/api/monitors/run/route.ts:6-22`; `src/app/api/alerts/run/route.ts:4-19`. | Inconsistencia y comparación no timing-safe. |
| **C-22** | MEDIA | API live | Las rutas `/api/live/*` no exigen escritorio; `bot/start` llama a `ensureRuntime` y `startDeployment`. | `src/app/api/live/bot/start/route.ts:3,39,59`; `src/app/api/live/deployments/route.ts:5,17`; sin comprobación `ORYON_DESKTOP_AUTOLOGIN`. | La web puede iniciar/parar estado de ejecución que no puede ejecutar; timers en serverless y estados inconsistentes. |

---

## 10. Conflictos entre informes

- **A-03 vs estado actual:** el informe A describía todo en `Float`; tras la remediación, los importes principales están en `Decimal` y quedan `Float` en métricas/configuración/datos externos. No es una contradicción, es evolución.
- **B-03 vs estado actual:** el informe B decía que no había cron de alertas; ahora hay `vercel.json` y GitHub Action, pero el cron de Vercel no se autentica. El hallazgo se mantiene parcialmente.
- **B-06 vs estado actual:** Next 16.4.3 → 16.4.6; el hallazgo original queda mitigado, pero aparecen altas transitivas de `npm audit`.
- **A-01 vs estado actual:** los conteos de migraciones cambiaron (18 SQLite / 19 Postgres) y las nuevas migraciones están alineadas; la tercera vía de escritorio sigue existiendo.
- **B-04 vs estado actual:** 2FA no existía; ahora está implementada y probada en producción.

---

## 11. Verificación de hallazgos críticos

Protocolo: leer código, trazar la ruta, buscar mitigaciones y clasificar.

### C-01 — Runtime en Vercel

- **Veredicto: CONFIRMADO.**
- **Evidencia:** `src/instrumentation.ts:26-45` solo sale con `ORYON_DISABLE_RUNTIME === "1"`; esa variable no está en producción. `runtime.ensureRuntime()` consulta todos los despliegues `running` (`runtime.ts:1356-1372`) y `startScheduler` repite cada minuto (`:1383-1402`). `resumeTelegram()` y `resumeTelegramBot()` se ejecutan igualmente.
- **Traza:** cold start de Vercel → `instrumentation.register()` → `ensureRuntime()` → `prisma.deployment.findMany({ status: "running" })` → `ensureTimer()` → `tickDeployment()` → `bridgeHealth()` contra `127.0.0.1:8765`.
- **Prueba mínima:** desplegar con un usuario con un despliegue `running`, abrir varias instancias y comprobar logs de `tickDeployment`/errores de puente. También se puede añadir un log temporal en `ensureRuntime`.
- **Corrección de alto nivel:** ejecutar todo el bloque de runtime/Telegram solo si `ORYON_DESKTOP_AUTOLOGIN === "true"` (o `process.env.VERCEL !== "1"`); dejar en Vercel solo Sentry/logs; mover watchdog y Telegram a un worker/PC.

### C-02 — Telegram en web

- **Veredicto: CONFIRMADO.**
- **Evidencia:** `telegramAvailable()` devuelve `true` sin condición (`client.ts:121-123`); la sesión se guarda en `dataDir()/telegram-session.txt` (`:45-59`), y `dataDir()` usa `APPDATA/HOME/cwd` (`runner/device.ts:20-24`). El estado de login pendiente vive en `state` de módulo.
- **Traza:** `/api/telegram/login/start` → `startLogin()` → cliente en memoria; `/api/telegram/login/code` en otra instancia no encuentra el estado; la sesión escrita en una instancia no está en las demás.
- **Prueba mínima:** en Vercel, iniciar login, completar el código y comprobar que una petición posterior a `/api/telegram/status` puede caer en otra instancia y perder la sesión.
- **Corrección:** `telegramAvailable()` debe devolver `false` en web; ocultar el panel en `/copy` con `AppOnlySection` y mantener Telegram solo en escritorio, o usar un worker con almacenamiento durable.

### C-03 — Firma de actualizaciones

- **Veredicto: CONFIRMADO.**
- **Evidencia:** `electron-builder.yml:75` `verifyUpdateCodeSignature: false`; `asar: false` en `:47`; `main.cjs:1045-1049` configura `autoUpdater` y feed genérico sin verificación de firma.
- **Prueba mínima:** `Get-AuthenticodeSignature` sobre `Oryon-Setup-0.1.28.exe` devuelve `NotSigned`; `latest.yml` solo aporta SHA-512.
- **Corrección:** firmar instalador y portable con OV/EV o Azure Trusted Signing; activar `verifyUpdateCodeSignature: true`; valorar `asar: true` con `asarUnpack` para binarios nativos.

### C-04 — Cron de monitores

- **Veredicto: CONFIRMADO [INFERENCIA OPERATIVA].**
- **Evidencia:** `vercel.json` agenda `/api/monitors/run`; la ruta exige `Authorization: Bearer` (`monitors/run/route.ts:6-22`); en producción solo está `ORYON_CRON_SECRET`, no `CRON_SECRET`; Vercel Cron usa `CRON_SECRET` para firmar sus peticiones.
- **Prueba mínima:** ejecutar `POST /api/monitors/run` sin cabecera contra producción → 401; revisar los logs del cron de Vercel. El GitHub Action de alertas sí envía `ORYON_CRON_SECRET`.
- **Corrección:** definir `CRON_SECRET` en Vercel (mismo valor que `ORYON_CRON_SECRET`) o añadir un workflow de GitHub para monitores; unificar el nombre y comparar con `timingSafeEqual`.

### C-05 — Rate limit por instancia

- **Veredicto: CONFIRMADO.**
- **Evidencia:** `src/lib/rate-limit.ts:11-28` usa Redis si existe; `:58-70` y el resto del archivo caen a `Map` en memoria. No hay `UPSTASH_*`/`KV_*` en producción.
- **Prueba mínima:** dos peticiones a instancias distintas y comprobar que los contadores no se comparten.
- **Corrección:** configurar Upstash Redis o Vercel KV; si no hay Redis, limitar por usuario autenticado además de por IP y añadir un límite global en el borde.

### A-01 — Migraciones

- **Veredicto: PARCIAL.**
- **Evidencia:** 18 migraciones SQLite y 19 Postgres; las tres nuevas (2FA, Decimal, integridad) están en ambos historiales. El escritorio sigue usando `schema-upgrade.cjs` y no aplica triggers/índices parciales.
- **Corrección:** unificar el historial o añadir un `ensureIntegritySchema` idempotente al escritorio; documentar la diferencia.

### B-01 — SSRF

- **Veredicto: MITIGADO.**
- **Evidencia:** `src/lib/security/url-safety.ts` resuelve DNS y bloquea loopback, privados, link-local, metadatos y hosts internos; `tests/url-safety.test.ts` cubre los casos. En escritorio se permite local para Ollama/LM Studio.
- **Prueba mínima:** llamar a `/api/ai/settings` con `http://127.0.0.1:11434` en entorno web → 422.

### B-02 — Idempotencia

- **Veredicto: PARCIAL.**
- **Evidencia:** `ingestSignal` crea la fila `Signal` antes de parsear/ejecutar y devuelve si hay `P2002`; `LiveOrder` tiene índice único parcial `(deploymentId, ticket)` en web. El escritorio no aplica el índice parcial.
- **Corrección:** añadir el índice y los triggers al esquema de escritorio; mantener la reserva de `Signal` como lock distribuido.

### B-04 — 2FA

- **Veredicto: MITIGADO y VERIFICADO.**
- **Evidencia:** TOTP RFC 6238 + códigos de recuperación; login en dos pasos; pruebas unitarias e integración; smoke test real en producción correcto el 17/11/2026.
- **Riesgo residual:** la firma del instalador y el runtime no están relacionados con 2FA, pero afectan a la cadena de confianza.

### B-05 — Límites de riesgo

- **Veredicto: MITIGADO.**
- **Evidencia:** `src/lib/risk/limits.ts` con `MAX_RISK_PCT=5`, `MAX_DAILY_LOSS_PCT=20`; `persistence/live.ts` y Telegram usan los clamps; tests en `tests/risk-limits.test.ts`.

---

## 12. Dependencias y vulnerabilidades

- Next.js **16.4.6**, React **19.3.0**, Prisma **6.19.3**, Electron **45.1.0**, electron-builder **26.18.0**.
- `npm audit --omit=dev`: **10 high, 0 critical**. Nombres: `@prisma/config`/`deepmerge-ts`, `@sentry/nextjs`, `@rollup/plugin-commonjs`, `@rollup/pluginutils`, `picomatch`, `fdir`, `tinyglobby`, `vite`.
- Varias son transitivas de herramientas de build (rollup/vite/picomatch); hay que confirmar si se ejecutan en runtime antes de tratarlas como explotables. Aun así, `picomatch` tiene un ReDoS con CVSS 7.5 y conviene actualizar.
- No se ejecutó `npm audit fix` para no cambiar dependencias durante la auditoría.

---

## 13. Desconocido / no revisado

- **Plan y límites reales de Vercel** (Hobby/Pro, concurrencia, duración máxima, región).
- **Backups y punto de recuperación de Postgres**: no hay configuración en el repositorio; depende del proveedor.
- **Stripe live/test y webhook real**: no se consultó la cuenta ni se completó un pago.
- **Entrega real de correo** (Gmail/SMTP/Resend) y rebotes.
- **MT5 real**: no se ejecutó una orden, no se probó reconexión, slippage ni kill switch de punta a punta.
- **Telegram real en web**: no se probó el flujo multiinstancia; se deduce del código.
- **VAPID/Sentry/AdSense**: no configurados en producción; no se probaron.
- **Firma del instalador**: no hay certificado; el release 0.1.28 está sin firmar.
- **Cobertura completa de las 115 rutas**: se revisaron los flujos principales y muestras; no es exhaustiva.
- **Virtual Office**: app separada; no se auditó su despliegue ni su seguridad.
- **Secretos en historial**: se hizo una revisión básica; se recomienda `gitleaks`/`trufflehog` antes de cualquier publicación.

---

## 14. Recomendaciones

### Corto plazo (S/M)

1. **Aislar el runtime de Vercel:** añadir `ORYON_DESKTOP_AUTOLOGIN === "true"` al bloque de `instrumentation.ts` y definir `ORYON_DISABLE_RUNTIME=1` en Vercel como defensa en profundidad. (S)
2. **Corregir el cron:** definir `CRON_SECRET` en Vercel o añadir un workflow de monitores; unificar `ORYON_CRON_SECRET`/`CRON_SECRET` y usar `timingSafeEqual`. (S)
3. **Rate limit compartido:** configurar Upstash Redis o Vercel KV. (S)
4. **Telegram solo escritorio:** `telegramAvailable()` falso en web y ocultar el panel; no iniciar `resumeTelegram` en Vercel. (S)
5. **Firma de instaladores:** OV/EV o Azure Trusted Signing; activar `verifyUpdateCodeSignature`. (M)
6. **Logs:** quitar `textPreview`/IDs de Telegram y destinatarios de correo; añadir redacción al logger. (S)
7. **Correo:** mover el outbox a `dataDir()`/tmp con permisos 0600 y fallar de forma visible si no hay proveedor en producción. (S)
8. **Escritorio:** añadir triggers/índices parciales a `schema-upgrade.cjs`. (S)
9. **CI:** añadir un job de Windows que compile y empaquete sin firmar. (M)

### Medio plazo (M/L)

10. **Cola durable** para alertas, monitores, backtests y optimizaciones (BullMQ/Redis o Cloudflare Queues). (M)
11. **Cachear `getEffectivePlan`** por petición y revisar consultas N+1. (S)
12. **Code splitting** de `StrategyLab`, `OptimizePanel`, `TelegramPanel` y `PortfolioLab` con `next/dynamic`. (S)
13. **VAPID, Sentry y región** de Vercel. (S)
14. **Backups de Postgres** y plan de restauración. (M)

### Largo plazo (L)

15. **Worker dedicado** para Telegram y ejecución, fuera de serverless. (L)
16. **Unificación completa** de migraciones SQLite/Postgres/escritorio. (L)
17. **Firma EV/Azure** y reputación de SmartScreen. (M/L)
18. **Auditoría de las 115 rutas** y pruebas de carga. (L)

---

## 15. Cierre

Auditoría de solo lectura completada. No se modificó el código de la aplicación durante la auditoría; el informe se ha escrito en `docs/auditoria/` por petición expresa del usuario.

Quedan tres riesgos que no deberían esperar: **C-01** (runtime en Vercel), **C-04** (cron de monitores) y **C-05** (rate limit sin Redis). El resto puede abordarse por prioridad.

> Remediación aplicada: ver [remediacion-2026-11-18.md](remediacion-2026-11-18.md).
