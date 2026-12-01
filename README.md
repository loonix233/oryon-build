# Oryon

Constructor de estrategias de trading con IA y laboratorio de backtesting
determinista. Forex y cripto. Ejecución en vivo opcional contra MetaTrader 5 a
través de un puente local, siempre empezando en simulación.

> El rendimiento pasado no garantiza resultados futuros. Oryon es una
> herramienta de análisis, no asesoramiento financiero.

---

## Qué es y qué no es

**Sí hace:**

- Definir estrategias en un formato estructurado y validado
- Construir reglas de entrada y salida desde la interfaz (precio, indicadores, valores)
- Añadir y quitar indicadores (medias, osciladores, bandas, canales y volumen) sin tocar código
- Ejecutar backtests deterministas con costes (spread, comisión, slippage)
- Usar velas reales de Binance (cripto) y Yahoo Finance (forex), sin clave de API
- Revertir posición en señal contraria, o ignorarla y esperar stop/objetivo
- Mostrar métricas separadas: retorno, drawdown, Sharpe, profit factor, exposición
- Guardar estrategias y versiones inmutables en base de datos
- Registrar cada backtest sobre la versión exacta que se ejecutó
- Comparar hasta 4 ejecuciones: curvas normalizadas y métricas con diferencias
- Analizar robustez con walk-forward y Monte Carlo
- Optimizar parámetros por búsqueda en rejilla sobre la muestra actual, con
  ranking por retorno, profit factor, Sharpe o equilibrio riesgo/beneficio
- Validar esos parámetros con walk-forward: entrenar en un tramo y medir en el
  siguiente, comparando contra la estrategia sin reoptimizar
- Ver si el óptimo está rodeado de vecinos parecidos con un mapa de sensibilidad
  de dos parámetros, antes de darle credibilidad
- Servir de base para que la IA proponga definiciones revisables
- Guardar cada propuesta del operador IA y seguirla **en papel** con las velas
  posteriores: entrada, stop, objetivo o caducidad, sin enviar órdenes
- Desplegar una versión en un bróker real vía puente local de MT5: primero en
  simulación (dry) y, con consentimiento explícito, en modo live
- Probar el laboratorio sin cuenta; guardar estrategias, usar la IA, consultar
  el historial y operar exige sesión, con cada cuenta aislada del resto
- Importar y exportar estrategias en JSON y compartir enlaces públicos de solo
  lectura, sin exponer la cuenta
- Comparar el backtest con buy & hold y calcular PSR, DSR y un proxy de PBO
- Empezar con un asistente de 5 pasos, 3 plantillas y una explicación del
  resultado en lenguaje llano
- Instalar la app como PWA y usar el dashboard y el monitor de despliegues
  desde el móvil
- Gestionar la cuenta en local: cambiar la contraseña, descargar una
  exportación JSON **completa** (estrategias, backtests, despliegues, copy,
  Telegram, espejo y runner) y borrar la cuenta con confirmación

**No hace todavía:**

- Gestión de credenciales de broker (el puente usa la sesión de la terminal que
  ya está abierta en tu equipo)
- Cripto en vivo (MetaQuotes-Demo no ofrece CFD de cripto)
- Puntuación única de "fiabilidad"

## Arrancar

```bash
npm install
npm run db:deploy   # aplica migraciones y crea prisma/dev.db (SQLite)
npm run dev
npm run mt5:bridge   # opcional: puente local a MetaTrader 5 (ver «Ejecución en vivo»)
```

Abre http://localhost:3000. La portada, el laboratorio (`/lab`) y los cálculos
son públicos; guardar estrategias, usar la IA, consultar la biblioteca
(`/strategies`), el operador y operar exigen sesión. La cuenta se gestiona en
`/cuenta`.

## Cuentas y sesiones

- **Registro** en `/register` con correo y contraseña (mínimo 8 caracteres).
  La contraseña se guarda como hash **scrypt** con sal (`src/lib/auth/password.ts`);
  nunca en claro y sin dependencias externas.
- **Sesión** con estado en base de datos: la cookie `oryon_session` lleva un
  token aleatorio de 32 bytes y en la tabla `Session` solo se guarda su SHA-256.
  Caducidad de 30 días, `HttpOnly` y `SameSite=Lax`; en producción también
  `Secure` (solo HTTPS).
- **Cierre de sesión** en la cabecera (*Salir*): borra la fila de la sesión y la
  cookie, así que el token deja de valer de inmediato.
- **Verificación en dos pasos (TOTP)**: se activa en `/cuenta` → *Seguridad*.
  Muestra un secreto para la aplicación de autenticación (Google Authenticator,
  Aegis, 1Password…), exige un código de 6 dígitos para confirmar y entrega diez
  códigos de recuperación de un solo uso. El secreto se guarda cifrado; el login
  pide contraseña y código. Con 2FA activo, la app de escritorio **deja de entrar
  sola** y pide contraseña y código en cada arranque.
- **Aislamiento**: cada consulta y mutación recibe el `userId` de la sesión y
  filtra por él. Una estrategia o un despliegue de otra cuenta responde como si
  no existiera, tanto en la interfaz como en la API.
- **Acceso**: la portada, el laboratorio y los cálculos (backtest, robustez,
  optimización y mapa de sensibilidad) son públicos. Se puede probar el motor
  sin cuenta. Guardar estrategias, usar la IA, ver el historial del operador y
  operar exigen sesión. El borrador del laboratorio se guarda en
  `sessionStorage`, así que ir a entrar y volver no pierde los cambios.
  Si despliegas Oryon en internet, configura el limitador compartido
  (ver «Seguridad web») o vuelve a exigir sesión: los cálculos son costosos a
  propósito.
- **Límite de cálculos**: las rutas públicas llevan un tope por IP
  (`src/lib/rate-limit.ts`), con ventana deslizante de un minuto: 40 peticiones
  para backtest y walk-forward, y 10 para optimización y sensibilidad. Al
  pasarse responden `429` con `Retry-After` y un aviso en español; el
  laboratorio desactiva el botón y muestra una cuenta atrás mientras dura la
  espera. Con Redis configurado la cuenta es compartida entre instancias; sin
  Redis cae a memoria local y la IP sale de `x-forwarded-for` o `x-real-ip`.
- **Bloqueo en servidor**: `src/proxy.ts` hace una comprobación optimista de la
  cookie para las rutas privadas (redirige páginas a `/login?next=…` y devuelve
  401 en `/api/*`), pero la validación real se hace en cada página
  (`requireUser`) y en cada route handler (`getApiUser`). Una cookie inventada
  no da acceso a nada.
- **Datos anteriores al registro**: si vienes de la versión de un solo usuario,
  la primera cuenta que se registre hereda las estrategias y despliegues de
  `local@oryon.local` y esa cuenta interna se elimina. Solo ocurre una vez.
- **Gestión de cuenta** en `/cuenta`: cambiar la contraseña (pide la actual,
  cierra el resto de sesiones y abre una nueva), descargar un JSON con el
  usuario, estrategias y versiones, backtests, tester, despliegues, órdenes,
  eventos, snapshots, propuestas IA, copy, espejo, runner, Telegram y señales.
  Nunca incluye contraseña, sesiones, claves de IA ni el API hash de Telegram;
  el JSON indica qué campos se han redactado. El borrado usa las cascadas del
  esquema: desaparecen estrategias, despliegues, historial, enlaces compartidos
  y propuestas.
- **Verificación de correo**: al registrarse se envía un enlace de un solo uso
  (24 h) a `/verificar?token=…`. La cuenta funciona igual mientras no se
  confirme, pero `/cuenta` marca el correo como pendiente y permite reenviar.
- **Recuperación de contraseña**: `/recuperar` pide el correo y envía un enlace
  de una hora a `/recuperar/<token>`. Al guardar la nueva contraseña se cierran
  todas las sesiones y se abre una. La respuesta al pedir el enlace es siempre
  la misma, exista o no la cuenta.

### Seguridad web

- **Rate limit de autenticación** (`src/lib/security/auth-rate-limit.ts`):
  - login: 30 intentos por IP y 10 por correo cada 15 minutos;
  - 5 contraseñas fallidas bloquean el correo con castigo progresivo de 15 min,
    1 h, 6 h y 24 h;
  - registro: 5 por IP/hora y 3 por correo/día;
  - recuperación y reenvío de verificación: 5 por IP/15 min y 3 por correo/hora;
  - enlaces de un solo uso: 30 intentos por IP/15 min;
  - cambio de contraseña: 5 intentos por usuario/15 min.
- **Rate limit compartido**: define `UPSTASH_REDIS_REST_URL` y
  `UPSTASH_REDIS_REST_TOKEN` (o `KV_REST_API_URL`/`KV_REST_API_TOKEN` de Vercel
  KV). La ventana se implementa con un script Lua atómico. Si Redis falla o no
  está configurado, se usa la memoria local como red de seguridad; con varias
  instancias sin Redis cada una cuenta por su lado.
- **Comprobación de `Origin`**: toda mutación de `/api/*` exige que el
  `Origin` coincida con la app (`ORYON_APP_URL`), el host real o
  `ORYON_ALLOWED_ORIGINS`. Los clientes sin navegador (runner de MT5, scripts)
  siguen funcionando. La oficina virtual en desarrollo usa `:3001`; en
  producción, define `ORYON_OFFICE_ORIGIN` si se sirve desde otro dominio.
- **Cabeceras**: CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options:
  nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  `Cross-Origin-Resource-Policy`, `X-Permitted-Cross-Domain-Policies` y
  `Cache-Control: no-store` en API. HSTS solo se envía por HTTPS.
- **CSP**: la app usa Cache Components/PPR, que no es compatible con una CSP de
  nonce para el shell estático. Por eso se permite `'unsafe-inline'` en scripts
  y estilos, pero se bloquean handlers inline (`script-src-attr 'none'`),
  objetos, frames, `base-uri` externo y formularios externos. Si algún día se
  desactiva PPR, se puede pasar a nonce en `src/lib/security/headers.ts`.
- **Sin bypass de desarrollo por defecto**: `getApiUser()` exige sesión. Para
  pruebas locales se puede activar `ORYON_DEV_BYPASS=1`, que solo funciona con
  `NODE_ENV=development` y con una cuenta real; nunca en producción.

### Observabilidad

- `src/lib/observability/logger.ts` parchea `console.log/info/warn/error` para
  emitir **una línea JSON** con `timestamp`, `level`, `service` y el mensaje.
  Así los 41 `console.*` existentes pasan a ser logs estructurados sin tocar
  cada llamada.
- **Registro propio de errores** (no requiere cuentas): `onRequestError` guarda
  cada fallo en la tabla `ErrorLog` agrupado por huella, sin rutas ni correos,
  avisa por email al operador la primera vez y lo muestra en `/errores` (solo el
  operador). El cron y las alertas dejan de depender de un servicio externo.
- **Sentry o GlitchTip (opcional)**: define `SENTRY_DSN` (servidor) y
  `NEXT_PUBLIC_SENTRY_DSN` (navegador). Si hay DSN, los errores se envían también
  allí; si no, el registro propio sigue funcionando.
  `src/instrumentation.ts` inicializa el servidor y captura errores de rutas
  con `onRequestError`; `src/instrumentation-client.ts` hace lo mismo en el
  navegador y enlaza las transiciones del router.
- La recolección de datos está minimizada: sin cookies, sin cuerpos HTTP, sin
  query params, sin variables locales de stack y sin datos de usuario. Los
  errores enviados desde `console.error` incluyen solo los argumentos
  serializados de forma segura.

### Correo en local y en producción

El modo recomendado es **Gmail con una contraseña de aplicación**:

1. Activa la verificación en dos pasos en tu cuenta de Google.
2. Crea una contraseña de aplicación en
   <https://myaccount.google.com/apppasswords>.
3. Añade a `.env`:

   ```bash
   GMAIL_USER=tu.correo@gmail.com
   GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
   ```

4. Comprueba el envío con `npm run mail:test` (te manda un correo a ti mismo).

También sirve cualquier servidor SMTP (`ORYON_SMTP_*`) o Resend
(`RESEND_API_KEY`). Con Resend, el remitente de pruebas
`onboarding@resend.dev` **solo entrega al correo con el que se creó la cuenta
de Resend**; para enviar a cualquier destinatario hay que verificar un dominio
y usar `ORYON_MAIL_FROM` con ese dominio. Si no hay nada configurado, los
correos **no salen a internet**: se guardan en `.mail-outbox.jsonl` en la raíz
del proyecto y se registra solo el destinatario y el asunto (el cuerpo puede
llevar enlaces con tokens y no se imprime). Ese buzón es solo para
desarrollo: el enlace nunca se devuelve en la respuesta HTTP, porque quien
conozca tu correo podría usarlo para cambiar la contraseña.

| Variable | Por defecto | Qué es |
| --- | --- | --- |
| `ORYON_COOKIE_SECURE` | `true` en producción, `false` en desarrollo | Fuerza el flag `Secure` de la cookie. Ponlo a `false` solo para probar `next start` en local sin HTTPS. |
| `ORYON_APP_URL` | origen de la petición | URL pública usada en los enlaces de los correos. Detrás de un proxy conviene fijarla (por ejemplo `https://oryon.example.com`). |
| `GMAIL_USER` | vacío | Cuenta de Gmail que envía los correos. |
| `GMAIL_APP_PASSWORD` | vacío | Contraseña de aplicación de 16 caracteres. No es la contraseña normal de la cuenta. |
| `ORYON_SMTP_HOST` / `_PORT` / `_SECURE` / `_USER` / `_PASS` | vacío | Servidor SMTP alternativo. |
| `RESEND_API_KEY` | vacío | Alternativa a SMTP: envía por HTTPS con Resend. |
| `ORYON_MAIL_FROM` | la cuenta que envía | Remitente visible. En Gmail debe ser la misma cuenta o un alias autorizado. |

La sesión no usa JWT ni cifra la cookie: el token es opaco y la autorización se
resuelve contra la base de datos en cada petición. Para desplegar en un servidor
real, sirve Oryon por HTTPS y deja `ORYON_COOKIE_SECURE` sin definir.

## Decisiones de arquitectura

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Modelo | Motor propio, estrategia como datos | Control total sobre versiones y métricas |
| Stack | Next.js 16 + TypeScript + Prisma | Un solo lenguaje, despliegue simple |
| Base de datos | SQLite en local, Postgres en producción | Cero instalación para desarrollar |
| Constructor | IA + bloques visuales | La IA propone, el editor valida |
| Mercados | Forex y cripto | Ambos desde el MVP |
| Ejecución | Backtest, simulación y puente local de MT5 | Sin credenciales; lo real siempre opt-in |

### Principio central

Una estrategia **no es código**: es una definición JSON validada con Zod
(`src/lib/strategy/schema.ts`). El editor, la IA y el motor comparten ese
formato. Eso es lo que hace posible comparar versiones y reproducir resultados.

```ts
type Strategy = {
  schemaVersion: 1;
  name: string;
  market: "forex" | "crypto";
  symbol: string;
  timeframe: "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
  direction: "long" | "short" | "both";
  reverseOnOpposite: boolean;
  indicators: IndicatorSpec[];
  entry: { long: ConditionGroup | null; short: ConditionGroup | null };
  exit: { long: ConditionGroup | null; short: ConditionGroup | null };
  risk: { positionSizePct; stopLossPct; takeProfitPct; maxBarsInTrade };
  costs: { spreadPct; commissionPct; slippagePct };
};
```

## Estructura

```
src/
  app/
    page.tsx                    Landing
    login/page.tsx              Entrar
    register/page.tsx           Crear cuenta
    lab/page.tsx                Laboratorio (carga ?s=estrategia o ?v=versión)
    strategies/page.tsx         Biblioteca
    strategies/[id]/page.tsx    Historial de versiones y ejecuciones
    strategies/[id]/comparar/page.tsx  Comparador de ejecuciones
    operador/page.tsx           Historial del operador IA y seguimiento en papel
    operar/page.tsx             Operar: cuenta, puente y lista de despliegues
    operar/[id]/page.tsx        Monitor de un despliegue
    api/backtest/route.ts       Motor de backtest
    api/auth/register/route.ts  Crear cuenta + sesión
    api/auth/login/route.ts     Iniciar sesión
    api/auth/logout/route.ts    Cerrar sesión
    api/walkforward/route.ts    Análisis por tramos contiguos
    api/optimize/route.ts       Optimización por rejilla de parámetros
    api/optimize/walkforward/route.ts  Validación out-of-sample por tramos
    api/optimize/sensitivity/route.ts  Mapa de sensibilidad de dos parámetros
    api/ai/strategy/route.ts    Propuesta de estrategia con IA
    api/ai/chart/route.ts       Operador IA sobre el gráfico de velas
    api/ai/proposals/route.ts   Historial de propuestas y estadísticas
    api/strategies/route.ts     Crear estrategia / nueva versión
    api/strategies/[id]/route.ts Borrar estrategia
    api/strategies/run/route.ts Registrar ejecución
    api/strategies/seed/route.ts Importar ejemplos
    api/live/status/route.ts    Salud del puente y de la cuenta
    api/live/symbols/route.ts   Búsqueda de símbolos en el bróker
    api/live/deployments/route.ts        Listar y crear despliegues
    api/live/deployments/[id]/route.ts    Detalle, iniciar/parar/cerrar, borrar
    api/live/deployments/[id]/tick.ts     Ciclo manual
  components/
    StrategyLab.tsx       Editor + ejecución + guardado (cliente)
    AiStrategyDialog.tsx  Prompt, propuesta validada y aplicación al editor
    ExportMql5Dialog.tsx  Código MQL5, avisos, copiar y descargar
    ConditionEditor.tsx   Constructor de reglas (Y/O)
    PriceChart.tsx        Velas, hover con precio, operaciones y plan IA
    ResultChart.tsx       Pestañas Velas / Equity del resultado
    AiOperatorPanel.tsx   Propuesta del operador IA (sin órdenes)
    EquityChart.tsx       Curva de equity en SVG
    ComparisonChart.tsx   Curvas normalizadas superpuestas
    ComparePicker.tsx     Selección de ejecuciones a comparar
    RobustnessPanel.tsx   Walk-forward y Monte Carlo
    OptimizePanel.tsx     Rejilla de parámetros, ranking y aplicación al editor
    ImportPresetsButton.tsx
    DeleteStrategyButton.tsx
    DeployDialog.tsx         Elección de versión, modo, símbolo y riesgo
    DeploymentMonitor.tsx    Estado, métricas, órdenes y registro en vivo
    HeroPreview.tsx       Vista previa del hero
    AuthShell.tsx         Marco editorial de acceso
    AuthForm.tsx          Formulario de registro y login (cliente)
    Nav.tsx
    NavUser.tsx           Sesión en la cabecera
    LogoutButton.tsx
  lib/
    db.ts                 Cliente Prisma (singleton)
    format.ts             Fechas, porcentajes y precios en es-ES
    compare.ts            Límite y colores del comparador
    rate-limit.ts         Tope en memoria de los cálculos públicos
    auth/
      password.ts         Hash y verificación scrypt
      session.ts          Cookie, sesiones en base y `requireUser`
      accounts.ts         Registro, login y herencia de datos locales
      api.ts              Autorización de route handlers (401)
      next-path.ts        Validación de ?next= a rutas internas
    persistence/
      queries.ts          Lecturas (biblioteca, detalle, carga del lab)
      mutations.ts        Escrituras (guardar, registrar, borrar, sembrar)
      live.ts             Despliegues, eventos y órdenes en vivo
    live/
      bridge.ts           Cliente tipado del puente local de MT5
      runtime.ts          Temporizador, sizing, órdenes, reconciliación y stops
    strategy/
      schema.ts           Modelo + validación (Zod)
      presets.ts          Estrategias de ejemplo
      describe.ts         Resumen legible de condiciones
      mql5.ts             Generador de expert advisors MQL5
    ai/
      client.ts           Configuración y llamada al proveedor (JSON)
      chart-plan.ts       Tipo y validación de la propuesta sobre el gráfico
      paper.ts            Resolución en papel: entrada, stop, objetivo y caducidad
      proposals.ts        Persistencia, historial y estadísticas de propuestas
    backtest/
      engine.ts           Motor determinista
      robustness.ts       Walk-forward y Monte Carlo
      optimize.ts         Validación de ejes, rejilla, scoring y ranking
      walkforward-optimize.ts  Entrenamiento anclado y prueba out-of-sample
      sensitivity.ts      Mapa 2D, métricas, mejor celda y meseta
      indicators.ts       Medias, osciladores, bandas, canales y volumen
      metrics.ts          Métricas agregadas
      types.ts
    market/
      types.ts            Velas, temporalidades
      data.ts             Resolución de proveedor, caché y fallback
      synthetic.ts        Generador de datos de prueba
      providers/
        types.ts          Contrato de proveedor + utilidades
        binance.ts        Cripto (klines, sin clave)
        yahoo.ts          Forex (chart API, sin clave)
prisma/
  schema.prisma           Modelo de persistencia
  dev.db                  Base local (no se versiona)
src/proxy.ts              Redirección/401 optimista en rutas privadas
tests/                    Tests unitarios de las librerías puras (Vitest)
.github/workflows/ci.yml  Tipos, lint, tests y build en cada push/PR
bridge/
  oryon_mt5_bridge.py     Puente HTTP local a MetaTrader 5 (puerto 8765)
```

## Datos de mercado

| Mercado | Proveedor | Clave | Notas |
| --- | --- | --- | --- |
| Cripto | Binance (`/api/v3/klines`) | No | Paginado hasta 5.000 velas |
| Forex | Yahoo Finance (chart API) | No | API no oficial; 4h se agrupa desde 60m |

El laboratorio tiene un selector **Reales / Sintéticos**. Con `Reales`, si el
proveedor falla o devuelve menos de 30 velas, el motor cae al generador
sintético y devuelve un aviso visible en la interfaz: nunca muestra números
como si fueran de mercado sin decirlo.

Las velas reales se guardan en la tabla **`Dataset`** (clave estable
`provider:símbolo:temporalidad:velas`, array OHLCV y TTL por temporalidad). La
primera consulta va al proveedor; las siguientes usan memoria y luego SQLite,
así que un backtest repetido no vuelve a golpear Binance/Yahoo y la muestra
queda disponible para auditar. Cada `BacktestRun` guarda el `datasetId` que usó,
de modo que una ejecución se puede reproducir sobre las mismas velas.

Los cálculos pesados (backtest, walk-forward, optimización y sensibilidad) pasan
por una **cola en proceso** (`src/lib/jobs/heavy-queue.ts`): como máximo
`ORYON_HEAVY_CONCURRENCY` trabajos activos y `ORYON_HEAVY_QUEUE_MAX` en espera.
Si se llena o un trabajo espera más de `ORYON_HEAVY_QUEUE_TIMEOUT_MS`, la API
responde `503` con `Retry-After` en vez de tumbar la instancia. En despliegues
con varias instancias haría falta una cola durable compartida (BullMQ/Redis).

Los símbolos se normalizan: `BTCUSD` → `BTCUSDT` en Binance, `EURUSD` →
`EURUSD=X` en Yahoo, y `XAUUSD`/`NAS100`/`GER40` tienen alias a futuros e
índices.

## Reglas del motor

- Las señales se evalúan con el cierre de la vela `i` y se ejecutan a ese cierre.
- Stop y objetivo se comprueban en el rango de la vela; si ambos se tocan, gana el stop.
- Una sola posición abierta a la vez.
- Con `reverseOnOpposite`, la señal contraria cierra la posición y abre la opuesta en la misma vela. Sin él, la posición solo sale por stop, objetivo, tiempo o regla de salida.
- Los costes se aplican al entrar y al salir.
- El resultado es reproducible: mismos datos + misma estrategia = mismo resultado.

## Gráfico del backtest

El resultado se abre en la pestaña **Velas**; **Equity** sigue disponible al
lado. La vista de velas está pensada para leer la muestra sin perder detalle:

- La respuesta del backtest incluye como máximo **420 velas**. Si la muestra es
  mayor, se agrupan por bloques: apertura de la primera, máximo, mínimo y cierre
  de la última. El dibujo conserva la forma aunque el motor haya usado miles.
- Al pasar el cursor por el gráfico aparecen la fecha, el cierre y el **OHLC** de
  la vela bajo el puntero, con una cruz de referencia.
- Las operaciones se dibujan sobre el precio: triángulo de entrada (arriba en
  largos, abajo en cortos), círculo de salida y línea punteada entre ambas.
- El selector **Símbolo** propone pares habituales de Binance o de Yahoo Finance
  según el mercado, con **Otro símbolo…** para escribir cualquier otro. Cambiar
  mercado, símbolo o temporalidad limpia el resultado anterior para no mezclar
  muestras distintas.

## Comparador

En `/strategies/[id]/comparar` se eligen hasta 4 ejecuciones (por defecto, las
dos últimas). Las curvas se normalizan a base 100, así que se pueden comparar
aunque tengan distinto capital, símbolo o número de velas. La tabla muestra las
métricas de cada ejecución y la diferencia (Δ) frente a la primera columna:
verde cuando mejora, rojo cuando empeora (en drawdown y costes, bajar es mejor).

## Robustez

Después de cada backtest, el laboratorio calcula dos comprobaciones:

- **Walk-forward**: parte la muestra en 4 tramos contiguos y repite la estrategia
  en cada uno. Sirve para detectar resultados que dependen de un único periodo.
  Cada tramo recalcula sus indicadores, así que el primero pierde el
  calentamiento previo.
- **Monte Carlo**: remuestrea las operaciones cerradas (1.000 simulaciones, con
  semilla fija) para estimar el percentil 5, la mediana, el percentil 95 y la
  probabilidad de acabar en positivo. Mide cuánto depende el resultado del orden
  en que ocurrieron las operaciones.

### Buy & hold y rigor estadístico

El resultado incluye una curva de **buy & hold** con los mismos costes de ida y
vuelta, para responder a la pregunta incómoda: «¿esto bate a comprar y
mantener?». La tabla muestra retorno, drawdown y diferencia frente a la
referencia.

Además, el panel **Rigor estadístico** calcula:

- **PSR** (Probabilistic Sharpe Ratio): probabilidad de que el Sharpe real sea
  positivo, ajustando por muestra, asimetría y curtosis.
- **DSR** (Deflated Sharpe Ratio): la misma probabilidad descontando el mejor
  Sharpe esperable por haber probado `N` configuraciones. El número de pruebas
  se puede cambiar y el DSR se recalcula sin relanzar el backtest.
- **PBO (proxy walk-forward)**: en el optimizador, porcentaje de tramos en los
  que reoptimizar no supera a mantener los parámetros actuales. Es un proxy
  honesto del CSCV formal: no promete una probabilidad exacta, pero señala
  cuándo el ranking in-sample no generaliza.

### Compartir e importar estrategias

- **Exportar JSON** desde la ficha de la estrategia o desde el laboratorio.
- **Importar JSON** en el laboratorio (carga el borrador) o en la biblioteca
  (crea una estrategia nueva con su versión 1).
- **Compartir enlace**: genera un token de un solo uso por versión, guarda solo
  su SHA-256 y publica una página de solo lectura en `/s/<token>`. El enlace se
  puede revocar; al volver a compartir, el token anterior deja de funcionar.
  La página permite descargar el JSON y copiar la estrategia al laboratorio.

### Asistente de 5 pasos

`/empezar` es un asistente público: estilo (tendencia, reversión o ruptura),
mercado, temporalidad, riesgo y resultado. Al final ejecuta un backtest real,
muestra buy & hold, la curva de equity y una explicación determinista
(«Explícame este resultado») que no depende de la IA ni de una clave externa.
También se llega desde la portada y desde el laboratorio.

## Optimización de parámetros

El panel **Optimización de parámetros** del laboratorio prueba combinaciones de
periodos y riesgo sobre la muestra cargada y devuelve un ranking. Reutiliza el
mismo motor determinista del backtest, así que cada fila es una ejecución
completa, no una estimación.

Qué se puede mover:

- **Periodos de indicadores** (`indicator:<id>`), entre 1 y 500, en enteros.
- **Stop loss** y **take profit** en % del precio (0–100).
- **Velas máximas en operación** (`maxBarsInTrade`), en enteros.

Límites, pensados para que la petición siga siendo acotada y rápida:

| Límite | Valor |
| --- | --- |
| Ejes por optimización | 6 |
| Valores por eje | 12 (mínimo 2, sin duplicados) |
| Combinaciones totales | 300 |
| Resultados devueltos | 12 |

Objetivos disponibles:

- **Equilibrado** (por defecto): retorno neto − 1,5 × drawdown máximo.
- **Retorno neto**: mayor `netProfitPct`.
- **Profit factor**: mayor `profitFactor`.
- **Sharpe**: mayor `sharpe`.

Las combinaciones que no generan ninguna operación se descartan y se cuentan
aparte: una estrategia que no opera no debe ganar a una que pierde poco. La
línea base (la estrategia tal como está en el editor) se incluye siempre para
comparar. El orden es determinista: puntuación, retorno, menor drawdown y, como
último desempate, los parámetros.

**Aplicar** un resultado cambia solo el editor: no guarda ninguna versión, no
registra una ejecución y no envía órdenes. El backtest anterior se invalida y el
panel avisa de que el ranking ya no corresponde a la estrategia editada. Para
conservarlo hay que guardar la estrategia y volver a ejecutar el backtest.

> El ranking es **in-sample**: mide qué combinación encaja mejor en esta muestra,
> no cuál funcionará después. Un ganador con sobreajuste es fácil de producir.
> Valídalo con walk-forward, con otra muestra o con datos fuera de la ventana
> antes de darle credibilidad.

La lógica pura está en `src/lib/backtest/optimize.ts`, la ruta autenticada en
`POST /api/optimize` y la interfaz en `src/components/OptimizePanel.tsx`. La API
valida la estrategia y los ejes antes de cargar velas y devuelve `422` con la
lista de problemas si algo no encaja.

### Validación walk-forward

El botón **Validar walk-forward** responde a la pregunta que el ranking
in-sample no puede responder: *¿se mantiene el ganador cuando deja de ver los
datos?* El panel repite el proceso por tramos:

1. Divide la muestra en `tramos + 1` segmentos contiguos.
2. En cada tramo entrena con **todo lo anterior** (ventana anclada) y elige la
   mejor combinación con el objetivo activo.
3. Aplica esos parámetros al segmento siguiente, que no ha visto, y mide el
   resultado.
4. Compara cada tramo de prueba con la estrategia actual sin reoptimizar.

De 2 a 4 tramos, con al menos 120 velas por segmento. El retorno **OOS
encadenado** compone los tramos de prueba como si el capital pasara de uno al
siguiente; la **base encadenada** hace lo mismo con los parámetros fijos del
editor. La tabla muestra, por tramo, los parámetros elegidos, el retorno, el
drawdown, las operaciones, la base y la diferencia (Δ).

Si la reoptimización no supera a la base fuera de la muestra, el panel lo dice
sin rodeos: es la señal típica de sobreajuste o de un cambio de régimen. Cada
tramo recalcula sus indicadores, así que el primero pierde el calentamiento
previo. La ruta es `POST /api/optimize/walkforward` y la lógica pura está en
`src/lib/backtest/walkforward-optimize.ts`.

### Mapa de sensibilidad

El ranking devuelve un ganador, pero no dice si ese ganador está solo. El **mapa
de sensibilidad** cruza exactamente dos parámetros y pinta una métrica en cada
celda, para ver si alrededor del mejor valor hay una meseta o un precipicio. Un
óptimo rodeado de resultados malos suele ser ruido de la muestra.

Límites del mapa:

| Límite | Valor |
| --- | --- |
| Ejes | Exactamente 2 |
| Valores por eje | 12 (mínimo 2) |
| Celdas | 144 |

Métricas disponibles:

- **Retorno neto** (por defecto), **Profit factor**, **Sharpe** y **Equilibrado**:
  más es mejor.
- **Drawdown**: menos es mejor. El mejor se elige por el menor drawdown, no por
  el mayor.

Cada celda es una ejecución completa del mismo motor determinista, con el resto
de la estrategia intacta. Las celdas sin operaciones se muestran como «sin ops»
y no entran en la mediana ni en el cálculo de la meseta.

La lectura de robustez usa una regla explícita: se toma la mediana de las celdas
activas y se marca como «cerca del mejor» toda celda que supera el punto medio
entre esa mediana y el mejor valor. El porcentaje resultante es la **meseta**:

- **≥ 25 %**: meseta amplia. El resultado no depende de acertar un número exacto.
- **10–25 %**: meseta estrecha. Hay que comprobar que las celdas vecinas aguantan.
- **< 10 %**: pico aislado. Probablemente sea ruido de esta muestra.

Hacer clic en una celda lleva esos dos parámetros al editor, igual que **Aplicar**
en el ranking: no guarda, no ejecuta y no envía órdenes. Si la estrategia o la
muestra cambian, el mapa se marca como obsoleto en lugar de fingir que sigue
siendo válido. La ruta es `POST /api/optimize/sensitivity` y la lógica pura está
en `src/lib/backtest/sensitivity.ts`.

## Exportación a MQL5

El laboratorio puede convertir la estrategia actual en un **expert advisor**
para MetaTrader 5 sin guardar ni ejecutar nada. El botón *Exportar a MQL5*
genera el código en el navegador a partir del mismo JSON que usan el editor y
el motor, y permite copiarlo o descargarlo como `.mq5`.

Qué incluye el EA:

- Indicadores creados con handles nativos (`iMA`, `iRSI`, `iATR`, `iMACD`,
  `iBands`, `iADX`, `iStochastic`, `iIchimoku`, etc.) y buffers copiados una vez
  por vela. Los indicadores compuestos sin equivalente nativo se avisan en la
  propia exportación y el expert no arranca mientras estén presentes.
- Señales evaluadas sobre velas cerradas (`shift` 1 y 2), entrada a mercado en
  la apertura de la vela siguiente.
- Stop loss y take profit en % del precio, gestionados por el bróker.
- Una sola posición por símbolo y magic number, con reversión opcional cuando
  llega la señal contraria.
- Cierre por tiempo (`InpMaxBars`) y tamaño por % del equity, normalizado al
  lote mínimo, máximo y paso del símbolo, con comprobación de margen.
- Parámetros editables en el EA (`InpRiskPercent`, `InpStopLossPct`,
  `InpTakeProfitPct`, `InpMaxBars`, `InpMagic`, `InpSlippagePoints`).

El código se emite en **ASCII** (los acentos de comentarios y mensajes se
transliteran) para evitar problemas de codificación en MetaEditor. Aun así, el
EA **no es una traducción exacta del backtest**:

- Oryon ejecuta al cierre de la vela de señal; el EA entra en la apertura
  siguiente, así que el precio puede diferir por el hueco de apertura.
- Si una vela toca stop y objetivo, el orden real depende del bróker.
- Spread, comisión y slippage no se configuran en el EA: ajústalos en el
  Strategy Tester o en las condiciones de tu cuenta.
- El EA opera el símbolo del gráfico, no el símbolo fijo de la estrategia;
  adjúntalo al equivalente exacto de tu bróker (`EURUSD.a`, etc.).
- En cuentas pequeñas el tamaño calculado puede quedar por debajo del lote
  mínimo y el EA no abrirá la operación.

Estas diferencias se muestran como avisos en el diálogo. Compila en MetaEditor
y pruébalo en el Strategy Tester antes de operar con dinero real.

## Ejecución en vivo (MetaTrader 5)

Oryon puede operar una versión guardada directamente en MetaTrader 5. Todo pasa
por un **puente local**: un proceso Python en tu equipo que habla con la
terminal mediante el paquete `MetaTrader5` y expone un HTTP mínimo en
`127.0.0.1:8765`. Solo el servidor de Next.js habla con ese puerto; el
navegador nunca toca el bróker ni ve credenciales.

```
navegador ──► Next.js (runtime cada 30 s) ──► http://127.0.0.1:8765 ──► MetaTrader 5
                                              puente Python + token
```

### Instalación y arranque

```bash
pip install MetaTrader5          # Windows, junto a la terminal instalada
npm run mt5:bridge               # arranca bridge/oryon_mt5_bridge.py
```

La terminal MetaTrader 5 debe estar abierta y **AutoTrading activado** (botón
verde). El puente imprime la cuenta a la que se ha conectado. Variables en
`.env`:

| Variable | Por defecto | Qué es |
| --- | --- | --- |
| `ORYON_BRIDGE_URL` | `http://127.0.0.1:8765` | Dirección del puente |
| `ORYON_BRIDGE_TOKEN` | — | Bearer token; el puente rechaza peticiones sin él |

```bash
# .env
ORYON_BRIDGE_TOKEN=algo-largo-y-aleatorio   # generado por ti
```

El token vive solo en tu equipo (`.env` no se versiona) y el puerto solo abre en
`127.0.0.1`, así que el puente no es accesible desde la red. Si el puente está
apagado, `/operar` lo dice y el diálogo de despliegue ofrece el comando
`npm run mt5:bridge`.

### Cómo opera

1. Desde la ficha de una estrategia, **Operar en MT5** (o `/operar`). El diálogo
   muestra cuenta, servidor, si es demo o real, balance, versión, símbolo con
   lote mínimo/paso/contrato, tamaño por operación y límite de pérdida diaria.
2. Al crearlo, el despliegue queda **detenido**. Lo inicias desde su monitor.
3. El runtime evalúa la **última vela cerrada** (mismo criterio que el
   backtest) y consulta el bróker cada 30 segundos; hay botón de *ciclo manual*
   para probar sin esperar.
4. Cada ciclo guarda snapshot de equity, registra eventos y reconcilia las
   órdenes con las posiciones reales del bróker por *magic number*.

Detener puede **cerrar la posición abierta**; borrar el despliegue elimina sus
eventos, órdenes y snapshots.

### Modos: simulación y real

| Modo | Qué hace | Riesgo |
| --- | --- | --- |
| `dry` (por defecto) | Calcula tamaño, precio, SL/TP y registras la operación como simulada, usando precios y especificaciones reales del bróker | Ninguno: no se envía nada |
| `live` | Envía órdenes de mercado reales a la terminal | Real: requiere aceptar el aviso; en cuenta real además casilla explícita de consentimiento |

Salvaguardas, todas obligatorias:

- **El modo por defecto es siempre simulación.** Pasar a *Órdenes reales*
  exige aceptar «Entiendo que las órdenes llegarán al bróker y que puedo perder
  dinero»; si la cuenta no es demo, además «Permito operar en esta cuenta real
  bajo mi responsabilidad» (`allowReal`), validado también en el servidor.
- **Límite de pérdida diaria**: si el equity del día supera el porcentaje
  configurado, el despliegue se para solo y cierra su posición.
- **Datos caducados**: si la vela más reciente del bróker está más allá de
  1,5 × temporalidad (mínimo 90 minutos), no se opera y se avisa.
- **Símbolo coherente**: el símbolo del bróker debe ser la divisa de la
  estrategia o una variante de tu bróker (`EURUSD.a`, `EURUSDm`); si no, no se
  crea el despliegue, porque las señales y la orden no serían del mismo activo.
- **Tamaño mínimo**: si el riesgo calculado no llega al lote mínimo del
  símbolo, no se envía la orden y se explica en el registro con el riesgo y el
  equity usados.
- **Aislamiento**: cada despliegue recibe un *magic number* propio, así que
  Oryon solo reconcilia y cierra sus propias órdenes.
- Los stops (SL/TP) salen de la estrategia; el tamaño sale del porcentaje
  configurado en el despliegue, que puede diferir del backtest.

### Limitaciones conocidas

- Forex y metales en vivo; **el cripto no**: MetaQuotes-Demo no ofrece CFD de
  cripto y el puente no soporta mercados spot.
- La cuenta la maneja la terminal abierta en tu equipo: no se guardan
  credenciales de bróker en Oryon.
- Las órdenes de mercado pueden sufrir *slippage* real; el backtest modela
  costes, no garantiza el mismo resultado.
- El historial de deals se consulta en una ventana amplia (−7 d / +2 d) para
  tolerar la diferencia de zona horaria entre tu equipo y el servidor del bróker.
- Una sola posición abierta por despliegue, al igual que en el backtest.

## Copy trading

`/copy` ordena el catálogo público de **señales de MQL5** y ayuda a elegir a
quién copiar. Es importante entender el reparto de responsabilidades:

| Pieza | Quién la hace |
| --- | --- |
| Descargar y puntuar el ranking | Oryon (`POST /api/copy/sync`) |
| Suscribirse a la señal | Tú, una vez, desde MetaTrader 5 |
| Copiar las operaciones | MetaTrader 5, con su servicio de señales |
| Vigilar y cerrar posiciones | Oryon, por el puente local |

**Lo que no se puede**: la API de MT5 solo ve la cuenta conectada. No existe
forma de leer las operaciones privadas de otra cuenta ni de suscribirse a una
señal por código. Oryon lee las estadísticas que MQL5 publica en su listado
(páginas permitidas por su `robots.txt`) y no descarga historiales privados.

### Cómo se puntúa

Cada señal recibe una nota de 0 a 100 con los datos publicados:

- **35 %** rentabilidad del último mes (no el crecimiento histórico).
- **20 %** ratio de beneficio (*profit factor*).
- **15 %** antigüedad en semanas.
- **10 %** número de operaciones (tamaño de muestra).
- **10 %** porcentaje de acierto.
- **10 %** actividad.
- **−30 %** drawdown, y **−25** extra si pierde dinero este mes.

El filtro «Solo ganadoras» exige beneficio mensual positivo, al menos 12
semanas, 100 operaciones, drawdown ≤ 50 % y ratio ≥ 1,05. El riesgo se etiqueta
como bajo, medio, alto o extremo.

### Filtros avanzados

Bajo la lista hay un panel **Filtrar por riesgo y rentabilidad** con estos
campos, todos opcionales y combinables:

| Parámetro | Qué hace | Ejemplo |
| --- | --- | --- |
| `riesgo` | Nivel de riesgo exacto: `bajo`, `medio`, `alto` o `extremo` | `?riesgo=bajo` |
| `mes` | Beneficio mínimo del último mes, en % | `?mes=3` |
| `dd` | Drawdown máximo, en % | `?dd=20` |
| `semanas` | Antigüedad mínima, en semanas | `?semanas=52` |
| `ops` | Número mínimo de operaciones | `?ops=300` |
| `pf` | Ratio de beneficio mínimo | `?pf=1.3` |
| `precio` | Precio máximo mensual en USD (0 = solo gratis) | `?precio=50` |
| `subs` | Suscriptores mínimos | `?subs=20` |
| `orden` | `mensual`, `crecimiento` o `antiguedad` | `?orden=mensual` |
| `filtro` | `todas` para ignorar el filtro de ganadoras | `?filtro=todas` |

Se pueden combinar, por ejemplo
`/copy?riesgo=bajo&dd=20&mes=3&semanas=52&orden=mensual`. Las píldoras de
orden y de catálogo conservan el resto de filtros, y el contador bajo la
cabecera indica cuántas señales coinciden. Todo se resuelve en la consulta a
SQLite: no se filtra en el navegador.

### Uso

1. Abre `/copy` y pulsa *Actualizar catálogo* (12 páginas, ~600 señales) o
   *Leer catálogo completo* (57 páginas, ~2 700 señales, tarda un minuto).
2. Filtra y ordena. *Seguir* guarda la señal en tu lista; no ejecuta nada.
3. *Copiar* abre la ficha de MQL5. Suscríbete allí con tu cuenta de MQL5: el
   terminal empieza a replicar en la cuenta abierta.
4. Las posiciones que abre la señal aparecen en **Posiciones externas** (las que
   no llevan el `magic` de un despliegue de Oryon). Desde ahí puedes cerrarlas a
   mercado si algo va mal.

El catálogo se guarda en `CopySignal` (con `CopySignalSnapshot` diario) y las
señales guardadas en `CopyFollow`. La sincronización tiene un enfriamiento de
20 segundos para no castigar la web de MQL5.

Un historial bueno no garantiza ganar: el copy añade deslizamiento, comisiones
y retraso, y muchas señales con crecimiento enorme tienen drawdowns que
liquidarían una cuenta pequeña. Empieza en demo.

### Espejo real desde una cuenta origen

Además del copy nativo de MQL5, Oryon puede replicar **cualquier** cuenta a la
que tengas acceso de lectura: la de un amigo, una demo tuya o una cuenta de
señal con contraseña de inversor. Lo hace con dos puentes locales y sin que la
contraseña llegue nunca a la base de datos ni al navegador.

```
cuenta origen (contraseña de inversor)          tu cuenta destino
  puente 8766 · solo lectura        ──────▶     puente 8765 · opera
  Oryon lee posiciones                          Oryon envía las órdenes
```

| Pieza | Dónde vive |
| --- | --- |
| Contraseña de inversor | `.env.source` (fuera de git) |
| Configuración y tickets | `MirrorLink` y `MirrorOrder` en SQLite |
| Segundo terminal | `.mt5-source/` (copia portable, ignorada por git) |
| Motor de copia | `src/lib/copy/mirror.ts` |

**Puesta en marcha**

1. En la cuenta origen, consigue el **login**, el **servidor** y la
   **contraseña de inversor** (no la maestra).
2. Copia `.env.source.example` a `.env.source` y rellena los datos reales:
   esos valores son de ejemplo, no una cuenta válida.

   ```
   ORYON_SOURCE_LOGIN=<cuenta_origen>
   ORYON_SOURCE_PASSWORD=<contraseña_de_inversor>
   ORYON_SOURCE_SERVER=<servidor_exacto>
   ```

3. Arranca el segundo terminal:

   ```
   npm run mt5:source
   ```

   La primera vez copia MetaTrader 5 a `.mt5-source/` (~350 MB) para no tocar
   el terminal donde operas. El puente de origen escucha en el puerto 8766 y
   rechaza cualquier orden con un `403`.
4. Deja el terminal destino abierto con su puente (`npm run mt5:bridge`).
5. En `/copy`, panel **Espejo real**, pulsa *Activar espejo*.

**Qué replica y con qué límites**

- Lote proporcional al cociente de equity entre origen y destino. Si el origen
  trae stop, además se recorta para no arriesgar más de `riskPct` (por defecto
  1 %) del equity destino por operación.
- Se copian como máximo `maxPositions` posiciones (3 por defecto); el resto se
  omite y se explica el motivo en el panel.
- Cuando el origen cierra una posición, Oryon cierra la copia. Si cierras la
  copia a mano, Oryon la da por cerrada y no la reabre.
- Si la pérdida realizada del día supera `maxDailyLossPct` (3 % por defecto),
  cierra lo replicado, apaga el espejo y lo deja anotado.
- Las órdenes llevan `magic = 770001`, distinto del de los despliegues, para
  poder identificar y cerrar solo lo copiado.
- Si el destino es una cuenta **real** y no marcas *Permitir cuenta real*, el
  espejo no envía nada.

El tick corre cada 5 segundos mientras `npm run dev` esté vivo. Solo funciona
con el PC encendido y los dos terminales abiertos: no hay servidor remoto ni
ejecución en la nube.

## Operar y piloto desde la web

La web publicada no puede hablar con MetaTrader 5: el piloto se ejecuta en tu
PC y la web solo manda órdenes y enseña el estado real.

1. Abre la app de escritorio en el PC (con MetaTrader 5 y el puente en marcha).
2. En la web, entra en **Piloto automático** y pulsa *Generar código de
   vinculación*.
3. En la app, entra en **Piloto automático** → *Vincular este PC* y pega el
   código de 8 caracteres.
4. En unos segundos el PC aparecerá conectado. Elige estrategia, mercados y
   riesgo y pulsa *Activar bot en mi PC*.

El PC consulta la orden cada 20 s (`/api/runner/pull`), arranca o detiene los
despliegues en su MetaTrader y publica el estado en `/api/runner/report`. La
pestaña **Operar** muestra ese estado cuando estás en la web y el puente local
cuando estás en la app de escritorio.

El token del PC se guarda en `%APPDATA%/Oryon/runner.json`; en la base de la web
solo queda su hash. El código de vinculación caduca a los 10 minutos y sirve
una sola vez. Para instalaciones propias se puede fijar el token a mano con
`ORYON_RUNNER_URL` y `ORYON_RUNNER_TOKEN` en el PC y en la web.

## Señales de Telegram (copiar desde un canal)

En **Copy → Señales de Telegram** el cliente conecta su propia cuenta y Oryon
lee solo los mensajes de los traders que autorice. No hace falta meter un bot
en el canal: se usa la cuenta del cliente (userbot), que ya está dentro.

1. Crea una aplicación en <https://my.telegram.org> → *API development tools* y
   copia `api_id` y `api_hash`.
2. En la app de escritorio, **Copy → Señales de Telegram**, introduce esos dos
   datos y el teléfono con prefijo. Telegram manda un código y, si la cuenta
   tiene verificación en dos pasos, la contraseña.
3. Añade al trader por su `@usuario`. Se guarda su **ID numérico**, no el
   nombre, para que el filtro aguante renombres.
4. Los mensajes aparecen en la bandeja con lo que Oryon entendió y el motivo si
   se descartó. **En esta fase no se envía nada al bróker.**

Qué se comprueba antes de dar una señal por buena:

- Remitente permitido (y chat, si se indica).
- Símbolo reconocible, lado de la operación y precios coherentes (el stop en el
  lado correcto respecto a la entrada).
- Si las reglas no entienden el texto, se consulta al modelo; por debajo del
  70 % de confianza se queda como «no es orden».

La sesión se guarda en `%APPDATA%/Oryon/telegram-session.txt` (solo en el PC)
y se puede revocar desde Telegram → *Dispositivos*. La base central no guarda
sesiones ni credenciales.

**Fotos:** requieren un modelo con visión (`ORYON_AI_API_KEY` + `ORYON_AI_MODEL`).
Sin él, la imagen se marca como rechazada con el motivo, no se inventa nada.

**Aviso:** automatizar una cuenta personal no está soportado por Telegram y
puede acarrear limitaciones. Úsalo con una cuenta secundaria y en demo hasta
validar la lectura.

## Generación con IA

El laboratorio incluye **Proponer con IA**: describes la estrategia en español y
el asistente devuelve una definición JSON que se valida con el mismo esquema Zod
que usa el editor. Nada se guarda ni se ejecuta hasta que pulsas *Aplicar al
editor* y después guardas la versión.

- La petición va a `POST /api/ai/strategy`, un route handler del servidor.
- El modelo solo devuelve datos: no genera código ni ejecuta órdenes.
- Si la propuesta no cumple el esquema, la respuesta incluye los errores y no se
  aplica nada.
- La estrategia cargada en el editor se envía como base, así que la IA conserva
  mercado, símbolo o temporalidad cuando no pides cambiarlos.
- El resultado es siempre revisable: la vista previa muestra reglas, indicadores
  y riesgo antes de tocar el editor.

### Configuración por usuario

Cada cuenta conecta su propio proveedor desde **Operador → IA**. Es la vía
recomendada para una instalación recién descargada: no hace falta tocar `.env`
ni reiniciar el servidor.

- **Conexión rápida:** pega solo la clave y pulsa **Conectar**. Oryon reconoce
  el proveedor por el prefijo (`sk-`, `sk-ant-`, `gsk_`, `AIza`, `AQ.`, `xai-`,
  `pplx-`, `fw_`, `csk-`, `hf_`…), comprueba la clave y guarda URL, modelo y
  protocolo. Si el prefijo no se reconoce, puedes indicar el proveedor en un
  desplegable, sin escribir la URL ni el modelo.
- Presets para OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, DeepSeek,
  Mistral, xAI, Together, Perplexity, Fireworks, Cerebras, GitHub Models,
  Hugging Face, NVIDIA NIM, Moonshot, Ollama, LM Studio y el proxy local de
  Copilot. También puedes escribir a mano la URL, el modelo y el protocolo de
  cualquier API.
- Oryon habla tres dialectos: **OpenAI compatible**, **Anthropic** y **Google
  Gemini**. Con eso cubre prácticamente cualquier proveedor o pasarela propia.
- Botón **Probar conexión**: hace una llamada mínima al modelo antes de guardar
  y avisa si fallan la URL, la clave o el nombre del modelo.
- Si no hay ninguna configuración, Oryon también detecta automáticamente un
  proveedor local (Ollama, LM Studio o el proxy de Copilot) al vuelo, con caché
  de un minuto, así que una instalación con uno de ellos arrancado funciona sin
  tocar nada.
- En la app de escritorio el proveedor corre en tu PC; en una web alojada,
  `localhost` es el servidor, así que ahí conviene usar una API externa.
- La clave se guarda cifrada en la base local. En producción se recomienda
  definir `ORYON_SECRET` para derivar la clave de cifrado; en local se genera un
  secreto por instalación en `.oryon/ai-secret`.
- La configuración personal tiene prioridad sobre la del servidor.

Las variables de entorno siguen sirviendo como configuración por defecto del
servidor (por ejemplo, para el propietario de una instalación compartida):

| Variable | Alternativa | Por defecto |
| --- | --- | --- |
| `ORYON_AI_API_KEY` | `OPENAI_API_KEY` | — (salvo proveedor local) |
| `ORYON_AI_PROTOCOL` | — | `openai` (`openai`, `anthropic` o `gemini`) |
| `ORYON_AI_BASE_URL` | `OPENAI_BASE_URL` | `https://api.openai.com/v1` |
| `ORYON_AI_MODEL` | `OPENAI_MODEL` | `gpt-4o-mini` |

```bash
# .env
ORYON_AI_API_KEY=sk-...
# ORYON_AI_PROTOCOL=openai
# ORYON_AI_BASE_URL=https://api.openai.com/v1
# ORYON_AI_MODEL=gpt-4o-mini
```

Reinicia el servidor tras cambiar `.env`. Sin ninguna configuración, el botón
sigue visible y lleva al formulario; el resto del laboratorio funciona igual.

### Operador IA en el gráfico

Después de un backtest, **Operador IA → Analizar con IA** envía al modelo las
últimas 90 velas, la definición de la estrategia y las métricas de la ejecución.
La respuesta es una propuesta revisable:

- `long`, `short` o `wait`, con entrada, stop y objetivo en precios absolutos.
- Confianza subjetiva (0-100), horizonte, explicación y condición de
  invalidación.

El servidor valida la forma y la coherencia (`stop < entrada < objetivo` en
largos, al revés en cortos) y descarta precios fuera de un rango razonable
respecto al último cierre. La propuesta se dibuja sobre las velas y se puede
quitar en cualquier momento. **No se envía ninguna orden ni se toca el bróker**:
es una segunda opinión, no una señal garantizada.

La ruta es `POST /api/ai/chart` y comparte configuración con el generador de
estrategias (`src/lib/ai/client.ts`).

#### Historial y seguimiento en papel

Cada propuesta se guarda al generarse y aparece en `/operador`, junto con
estadísticas agregadas (propuestas, direccionales, abiertas, acierto y resultado
medio). El historial está aislado por cuenta.

El seguimiento es **en papel**: no hay órdenes, dinero ni comisiones. Con las
velas reales posteriores se comprueba qué habría pasado:

- **Entrada**: si está por encima del precio en un largo (o por debajo en un
  corto), se espera una ruptura; si está al otro lado, una vuelta al nivel.
- **Stop y objetivo**: se revisan vela a vela. Si una misma vela toca ambos,
  gana el stop, igual que en el motor de backtest.
- **Caducidad**: la entrada espera 48 velas; una operación abierta se cierra a
  los 200. Las propuestas sin resolver tras 1.200 velas o 45 días caducan.
- **Datos sintéticos**: se guardan como `untracked`, porque medirlas con el
  generador local no diría nada del mercado. Si el proveedor real falla y cae al
  generador, la resolución se pospone en vez de mezclar fuentes.

Estados posibles: `wait` (sin operación), `open` (esperando entrada), `entered`
(en papel), `hit_target`, `hit_stop`, `expired` y `untracked`. La consulta está
en `GET /api/ai/proposals` y la lógica pura en `src/lib/ai/paper.ts`.

### Proveedores

Oryon usa el formato Chat Completions de OpenAI, así que sirve cualquier
endpoint compatible. Si la URL es local (`localhost` o `127.0.0.1`) no hace
falta clave. Estos mismos valores se pueden pegar en **Operador → IA** sin tocar
el servidor.

| Proveedor | URL base | Modelo | Clave |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | Sí |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` | Sí |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Sí |
| Ollama | `http://localhost:11434/v1` | `llama3.2` | No |
| LM Studio | `http://localhost:1234/v1` | el que cargues | No |
| Copilot (proxy local) | `http://localhost:4141/v1` | `gpt-4.1` | No |

**Sobre Copilot:** GitHub Models cerró el 30 de julio de 2026 y la suscripción de
Copilot no ofrece una API pública con clave para aplicaciones de terceros. Para
reutilizarla hay proxys locales de la comunidad. Oryon incluye un atajo:

```bash
npm run ai:proxy   # autenticación por device code, puerto 4141
```

Después, en `.env`:

```bash
ORYON_AI_BASE_URL=http://localhost:4141/v1
ORYON_AI_MODEL=gpt-4.1
```

No están soportados por GitHub y pueden incumplir sus términos; úsalos solo en
local y con poco volumen. Si buscas algo estable, una clave de OpenAI,
OpenRouter o Groq, u Ollama en local, es la vía recomendada.

## PWA y móvil

Oryon se puede instalar como PWA desde el navegador:

- `src/app/manifest.ts` declara nombre, iconos, `start_url=/dashboard` y
  atajos a dashboard, laboratorio y asistente.
- `public/sw.js` cachea solo estáticos e iconos; nunca cachea API ni HTML
  autenticado. Si no hay red, una navegación cae en `/offline`.
- El registro del service worker se hace en `src/components/PwaRegister.tsx`
  solo en producción.
- El dashboard y el monitor de despliegues usan rejillas responsive, tablas con
  scroll horizontal y áreas táctiles; el menú de navegación ya se pliega en
  móvil. `viewport-fit=cover` deja hueco para el notch.

## App de escritorio (Windows)

La web no puede ejecutar MetaTrader 5: en Vercel no hay terminal ni puente. La
app de escritorio resuelve eso y quita de en medio las limitaciones de la nube:
servidor Next.js local, base SQLite en tu PC, puente de MT5 automático y ni una
llamada a Vercel.

```bash
npm run desktop:build     # compila Next en modo standalone y prepara desktop/app
npm run desktop           # abre la app (ventana de Electron)
npm run desktop:package   # crea el instalador NSIS y el portable en desktop/dist
npm run desktop:dev       # ventana contra `npm run dev` (solo para programar)
```

Qué hace al arrancar:

- Copia una base vacía a `%APPDATA%\Oryon\oryon.db` la primera vez. Ahí viven
  tus estrategias, despliegues y operaciones.
- Arranca el servidor en `127.0.0.1` con un puerto libre y abre la ventana.
- Lanza el puente de MT5 con el Python embebido en el paquete (incluye
  MetaTrader5 y numpy). No hace falta tener Python instalado ni ejecutar pip.
  Si el build se hizo con `ORYON_SKIP_BUNDLED_PYTHON=1`, usa el Python del
  sistema (`pip install MetaTrader5`).
- Entra directo: al abrir, crea la sesión de la única cuenta de la instalación
  y no pide contraseña (`ORYON_DESKTOP_AUTOLOGIN=true`). La primera vez, si no
  hay ninguna cuenta, abre el registro.
- **Sin tope diario por defecto**: los backtests y las llamadas de IA no se
  limitan en local. Si quieres un freno, define `ORYON_DESKTOP_DAILY_BACKTESTS`
  u `ORYON_DESKTOP_DAILY_AI` con un número; `0` o vacío deja sin límite.
- La app corre en **modo beta** (`ORYON_BETA_MODE`), así que tampoco se aplican
  los límites mensuales del plan: no habría forma de ampliarlos hasta que abra
  el cobro. La cola de cálculos y el rate limit siguen protegiendo el equipo.
- Escribe el registro en `%APPDATA%\Oryon\oryon.log` (bandeja → **Abrir carpeta
  de datos** o **Ver registro**).
- Muestra un icono en la bandeja con accesos a abrir la app, abrir el
  navegador, copias de seguridad y salir.
- En `%APPDATA%\Oryon\config.json` puedes añadir un bloque `legal` con los datos
del titular (`name`, `address`, `email`, `vatId`, `country`, `jurisdiction`…)
para que la app instalada muestre las páginas legales completas sin variables
de entorno. Reinicia la app después de guardarlo.

En `/cuenta` → **App de escritorio** puedes activar el arranque con Windows,
  cerrar a la bandeja, notificaciones nativas e informes locales de fallos.
- Las notificaciones nativas muestran actualizaciones, alertas del monitor y
  pausas automáticas de la cesta de copy. Los ajustes se guardan en
  `%APPDATA%\Oryon\config.json`.

**Copias de seguridad**: en `/cuenta` → **App de escritorio** se crean copias
consistentes de SQLite con `VACUUM INTO` en `%APPDATA%\Oryon\backups`. Se pueden
descargar, borrar o restaurar. Restaurar guarda antes una copia de emergencia,
para el servidor, reemplaza la base y reinicia la app. En la web esta sección no
aparece.

**Crash reporting**: el proceso principal de Electron y sus procesos hijos
guardan informes JSON en `%APPDATA%\Oryon\crashes`. Si defines
`ORYON_CRASH_SUBMIT_URL` con un endpoint o un DSN de Sentry/GlitchTip, Electron
envía minidumps automáticamente. El usuario puede desactivar ese envío en
`/cuenta` → **App de escritorio**. Sin endpoint no sale nada del equipo.

**Un solo usuario**: la primera cuenta que se registra queda como única cuenta
de esa instalación; después el registro se cierra (`ORYON_SINGLE_USER=true`).
La comprobación se hace en el servidor, no en la interfaz.

**Actualizaciones automáticas**: la app empaquetada usa `electron-updater`.
Los instaladores se publican fuera del repositorio y se anuncian con
`public/downloads/latest.yml`; el código sigue en un repositorio privado y solo
se publican el instalador y los manifiestos. Destinos, por orden: hosting propio
por FTPS (`ORYON_UPLOAD_*`), S3/R2 (`ORYON_S3_*`), Vercel Blob y GitHub
Releases. Detalle en [docs/alojamiento-instaladores.md](docs/alojamiento-instaladores.md).
Para sacar una versión:

```bash
# sube la versión en package.json (por ejemplo 0.1.32)
npm run desktop:release -- --notes-file notas.txt
```

El script empaqueta, sube el `.exe` al primer destino disponible, reescribe
`latest.yml` y `releases.json` y **retira las versiones antiguas** (deja las dos
últimas). Después:

```bash
git add public/downloads && git commit -m "release: Oryon 0.1.32"
npx vercel --prod
```

La app comprueba al arrancar, descarga en segundo plano y pide reiniciar cuando
termina. Si eliges «Más tarde», se instala al cerrar. En desarrollo
(`npm run desktop`) no se activa. Para publicar un instalador ya firmado con tu
certificado:

```bash
npm run desktop:release -- --installer C:\ruta\Oryon-Setup-0.1.32.exe
```

**Descarga desde la web**: `/descargar` lee `public/downloads/latest.yml` y
muestra la versión y el instalador actuales. Al publicar una versión nueva no
hay que editar la web. Para usar un CDN propio, define
`ORYON_DESKTOP_DOWNLOAD_URL` con la URL directa. Importante: para que el
auto-update detecte una versión nueva hay que subir `version` en `package.json`;
reemplazar el `.exe` dentro del mismo release no cambia la versión que ve la app.

**Icono y firma**: `electron-builder.yml` usa `desktop/build/icon.ico` para el
ejecutable, el instalador NSIS, el desinstalador y la cabecera. Para firmar
localmente, define `CSC_LINK` y `CSC_KEY_PASSWORD` (o `WIN_CSC_LINK` /
`WIN_CSC_KEY_PASSWORD`) al ejecutar `npm run desktop:package`. También se puede
usar Azure Trusted Signing con `azureSignOptions`. Sin certificado, el instalador
se genera sin firmar y SmartScreen pedirá confirmación; el icono propio sí se
aplica siempre.

**Lo que cambia respecto a la web**: todo corre en este PC, así que cerrar la
app detiene el servidor y la ejecución en vivo. Para operar 24/5 hace falta
dejar el PC encendido (o un VPS con Windows).

## Legal y pagos

**Beta gratuita:** `ORYON_BETA_MODE=1` bloquea Stripe aunque existan claves y
desactiva AdSense aunque exista un client ID. La app de escritorio lo activa
siempre. Para abrir pagos, ponlo a `0` y configura Stripe/Tax; para anuncios,
ponlo a `0` y añade el ID de AdSense.


Las páginas `/legal`, `/legal/terminos`, `/legal/privacidad`,
`/legal/cookies`, `/legal/reembolsos` y `/legal/aviso-legal` son públicas y
están enlazadas desde el footer, el checkout y la lista de espera. Los datos del
titular salen de `ORYON_LEGAL_*` (ver `.env.example`). Si faltan, la página
muestra un aviso visible y no se debe publicar así.

El flujo de pago:
1. El usuario marca términos, privacidad y acceso inmediato.
2. `POST /api/billing/checkout` guarda la aceptación y crea la sesión de Stripe.
3. Stripe recoge dirección, datos fiscales y calcula impuestos con Stripe Tax.
4. El webhook firmado activa el plan. El portal de cliente permite cambiar
   método de pago, ver facturas, actualizar datos fiscales y cancelar.

**Planes:** Gratis (0 €), Pro (10 €), Equipo (20 €) y **Ultimate (30 €)**.
Ultimate incluye todas las funciones y no aplica cuotas: estrategias,
despliegues, backtests, carteras y llamadas de IA sin tope, más una plaza de
equipo (dos cuentas en total). Si no existe `STRIPE_PRICE_ULTIMATE_MONTHLY`, el
servidor crea el precio mensual en Stripe la primera vez (producto *Oryon
Ultimate*, 30 EUR) y lo reutiliza con la clave `oryon_ultimate_eur_monthly`.

Comandos de lanzamiento:

```bash
npm run launch:check   # qué variables faltan, sin mostrar secretos
npm run stripe:setup   # crea productos/precios con IVA incluido (Stripe)
```

La guía completa está en `docs/legal/lanzamiento.md` y el alta fiscal en
`docs/legal/alta-autonomo.md`.

Checklist antes de cobrar:
- Completar los datos legales y la dirección fiscal real.
- Activar Stripe Tax y registrar los países donde vendes.
- Crear precios mensuales y fundador con `tax_behavior` coherente (inclusive
  para B2C en la UE/Reino Unido).
- Configurar el portal de cliente y la URL de términos/privacidad en Stripe.
- Configurar `STRIPE_WEBHOOK_SECRET` y probar el webhook en modo test.
- Revisar con un profesional las cláusulas de consumo, impuestos y privacidad
  de cada país. Los textos incluidos son una base operativa, no asesoramiento
  jurídico ni una garantía de cumplimiento global.

### Google AdSense

AdSense está preparado pero **desactivado por defecto**. Define
`NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-...` y reconstruye. El banner de cookies
ofrece «Aceptar anuncios» o «Solo esenciales»; el script de Google solo se carga
con consentimiento y Consent Mode v2 empieza en denegado. `/ads.txt` se genera
con el publisher ID. Retirar el consentimiento recarga la página para detener
los anuncios ya cargados. Para que aparezcan anuncios sin tocar más código,
activa **Auto ads** en AdSense o añade bloques manuales con el slot
correspondiente. Antes de activarlo, revisa con un profesional el consentimiento
publicitario y las cláusulas de privacidad/cookies de tu caso.

## Tests y CI

```bash
npm test            # unitarios (Vitest)
npm run test:watch  # unitarios en modo interactivo
npm run test:e2e    # Playwright: flujo crítico completo
npm run e2e:install # instala Chromium si hace falta
```

**E2E**: `e2e/critical-flow.spec.ts` recorre registro → enlace de verificación
→ laboratorio → guardar → backtest → despliegue en simulación. `scripts/e2e-server.mjs`
usa una base `prisma/e2e.db`, un `ORYON_DATA_DIR` aislado y
`.e2e-mail.jsonl` como buzón; no toca la base ni los correos reales. Playwright
arranca el servidor en `127.0.0.1:3100`; en CI reutiliza el build con
`E2E_SKIP_BUILD=1`.

Los tests usan **Vitest** y solo tocan librerías puras: no abren base de datos
ni llaman a proveedores. Cubren:

- resolución en papel de propuestas (largo por vuelta y ruptura, corto,
  prioridad del stop en la misma vela, caducidad de entrada y de operación);
- validación y coherencia de las propuestas del operador IA;
- determinismo del generador sintético y del motor de backtest, además de sus
  métricas básicas;
- optimización: validación de ejes, producto cartesiano, scoring, ranking
  determinista y descarte de combinaciones sin operaciones;
- walk-forward: tramos contiguos sin solapes, ventana anclada, determinismo,
  encadenado del retorno y comparación con la base;
- mapa de sensibilidad: rejilla 2D ordenada, mejor celda según la métrica,
  drawdown invertido, determinismo, celdas sin operaciones y límites de ejes;
- estadística: CDF/inversa normal, momentos de retornos, PSR, DSR y castigo por
  número de pruebas;
- benchmark de buy & hold y explicación determinista del resultado;
- import/export de estrategias, redacción de secretos en la exportación de
  cuenta, CSP y comprobación de `Origin`;
- formato de números, porcentajes y precios en `es-ES`;
- tipos de dinero: los importes que se guardan o se envían al bróker son
  `Decimal` y la lista de `Float` está congelada para revisar cualquier alta;
- aislamiento por usuario: ninguna ruta de la API consulta un modelo con dueño
  sin filtrar por `userId` (con las excepciones documentadas);
- registro de errores: limpieza de rutas y correos, huellas estables y
  agrupación de fallos repetidos;
- firma SigV4 de las subidas a S3/R2 contra el vector oficial de AWS.

Ahora mismo son **63 archivos y 335 tests**.

El flujo de `.github/workflows/ci.yml` se ejecuta en cada push a `main` y en
cada pull request: instala dependencias con `npm ci`, genera Prisma Client,
prepara una SQLite efímera, pasa tipos, lint, tests y build, e instala Chromium
para ejecutar el E2E.

### Paridad de idiomas

`tests/i18n-parity.test.ts` comprueba que toda clave presente en cualquier
idioma existe en `en`, `pt`, `fr`, `de` e `it`, y que ninguna traducción está
vacía. Si añades una cadena y solo la traduces a un idioma, el test falla.
Los scripts temporales `scripts/tmp-i18n-*` se eliminaron; el flujo de trabajo
queda en los tests y en `src/lib/i18n/messages/`.

## Base de datos

Por defecto se usa **SQLite** (`prisma/dev.db`), sin instalar nada:

```bash
cp .env.example .env   # DATABASE_URL="file:./dev.db"
npm run db:deploy      # aplica prisma/migrations
npm run db:studio      # opcional, para inspeccionar
```

Durante el desarrollo, después de editar `prisma/schema.prisma`:

```bash
npm run db:migrate     # crea una migración nueva y la aplica
```

Las migraciones versionadas viven en `prisma/migrations` (SQLite). Para
**Postgres**, no cambies el esquema local: define `DATABASE_URL` con la cadena
de conexión y el build genera una copia con `provider = "postgresql"` y aplica
`prisma/postgres/migrations`. Los campos `Json` y las relaciones son
compatibles con ambos motores.

### Desplegar en Vercel

Vercel no tiene disco persistente, así que **SQLite no sirve allí**. El build de
producción genera una copia del esquema con `provider = "postgresql"` y la aplica
contra la base Postgres del proyecto:

```bash
npm run build   # detecta el entorno: SQLite en local, Postgres en Vercel
```

Pasos:

1. Crea una base **Postgres** (Neon, Vercel Postgres o Supabase) y copia su
   `DATABASE_URL` con `?sslmode=require`.
2. Importa el repositorio en Vercel o ejecuta `vercel` en la raíz.
3. Define estas variables de entorno en el proyecto:
   - `DATABASE_URL` — cadena de Postgres.
   - `ORYON_APP_URL` — `https://<tu-proyecto>.vercel.app` (sin barra final).
   - `ORYON_COOKIE_SECURE=true`.
   - `ORYON_ALLOWED_EMAIL` — el único correo que puede entrar (modo privado).
   - `RESEND_API_KEY` y `ORYON_MAIL_FROM` para los correos reales.
4. Despliega. El script `build` detecta que `DATABASE_URL` es de Postgres,
   genera el esquema equivalente, aplica `prisma migrate deploy` y luego
   `next build`. En tu PC, con `DATABASE_URL="file:./dev.db"`, compila
   directamente con SQLite.

**Lo que no funciona en Vercel**: la ejecución en vivo y el espejo necesitan los
puentes locales de MetaTrader 5 en `127.0.0.1:8765` y `:8766`. En la nube esas
llamadas fallan y las páginas lo dicen; el resto (constructor, backtest,
biblioteca, cuenta y copy) funciona igual.

**Bases ya existentes**: si la base de producción se creó antes con
`prisma db push`, no tiene historial de migraciones. El build lo detecta
(P3005), marca la migración inicial como aplicada y reintenta; no borra datos.
A partir de ahí, cada cambio de esquema debe venir con su migración en
`prisma/migrations` (SQLite) y `prisma/postgres/migrations` (Postgres).

### Cómo se guarda

- `Strategy` es el contenedor; `StrategyVersion` guarda la definición JSON
  completa. Editar **nunca** sobrescribe: crea la versión siguiente.
- `BacktestRun` apunta a una versión concreta y guarda métricas, curva de equity
  reducida y columnas desnormalizadas (retorno, drawdown, operaciones, win rate)
  para listar sin abrir el JSON. El JSON de métricas incluye también el
  benchmark de buy & hold y las probabilidades PSR/DSR.
- `StrategyShare` guarda solo el SHA-256 del token del enlace público y la
  versión compartida. Revocar el enlace borra la fila; no hay token en claro en
  la base.
- En vivo: `Deployment` guarda modo, símbolo, riesgo, límite diario, magic y
  estado; `DeploymentEvent` es el registro, `LiveOrder` las órdenes (reales o
  simuladas) y `LiveSnapshot` la curva de equity (se podan a 7 días).
- `AiProposal` guarda cada propuesta del operador IA con su versión (si la
  había), la muestra usada, los niveles, el estado del seguimiento en papel y el
  resultado. Se resuelve bajo demanda al abrir `/operador`.
- `Session` guarda el SHA-256 del token de la cookie, su cuenta y su caducidad.
- Cada `Strategy` y `Deployment` pertenece a un `User`; las lecturas y
  mutaciones filtran siempre por el `userId` de la sesión.
- Las mutaciones van por **API routes** (`POST /api/strategies`,
  `POST /api/strategies/run`, `DELETE /api/strategies/:id`,
  `POST /api/strategies/seed`) y el cliente refresca con `router.refresh()`.
  Se evitó a propósito Server Actions: en este entorno la petición se ejecuta
  pero la promesa del cliente no se resuelve.

## Oficina virtual 3D (Oryon Software Company)

La carpeta [`virtual-office/`](virtual-office/README.md) contiene una app Vite
independiente con una oficina 3D navegable:

- 17 departamentos y 26 empleados-IA, cada uno con su propio modelo.
- Sprint Studio para generar una web, app, SaaS, API o bot con entregables reales.
- Mesa quant con crypto y bolsa en vivo, indicadores, análisis y calculadora de riesgo.

```bash
npm run dev:all      # Next en :3000 + oficina en :3001
npm run office:dev   # solo la oficina (requiere Next para /api)
```

Configuración y detalles en [`virtual-office/README.md`](virtual-office/README.md).

## Hoja de ruta

1. ✅ **Datos reales** — Binance (cripto) y Yahoo Finance (forex), con caché en memoria y fallback sintético avisado.
2. ✅ **Persistencia** — estrategias, versiones inmutables y ejecuciones en base de datos, vía API routes.
3. ✅ **Editor de condiciones** — reglas editables desde la UI, con Y/O, indicadores y valores.
4. ✅ **Generación con IA** — prompt → definición validada → revisión humana.
5. ✅ **Comparación** — hasta 4 ejecuciones con curvas normalizadas y métricas con diferencias.
6. ✅ **Robustez** — walk-forward por tramos y Monte Carlo sobre las operaciones.
7. ✅ **Exportación a MQL5** — expert advisor generado desde la definición, con avisos sobre las diferencias frente al motor propio.
8. ✅ **Ejecución en vivo** — puente local de MetaTrader 5, despliegues en simulación o real con límites de seguridad, monitor con equity, órdenes y registro.
9. ✅ **Cuentas y sesiones** - registro con scrypt, sesión en base de datos y datos aislados por usuario; el laboratorio se prueba sin cuenta y guardar, la IA, el historial y operar exigen sesión. Incluye verificación de correo, recuperación de contraseña y gestión completa en `/cuenta`: contraseña, exportación JSON y borrado.
10. ✅ **Gráfico de velas y operador IA** — velas con hover de precio, selector de cripto y propuesta de operación dibujada sobre el gráfico, sin enviar órdenes.
11. ✅ **Historial del operador y modo papel** — cada propuesta se guarda, se resuelve con velas posteriores y se resume en `/operador`, sin órdenes ni dinero.
12. ✅ **Tests y CI** — Vitest sobre las librerías puras y GitHub Actions con tipos, lint, tests y build.
13. ✅ **Optimización de parámetros** — rejilla acotada sobre el motor determinista, ranking por objetivo, línea base y aplicación al editor sin guardar ni ejecutar.
14. ✅ **Validación walk-forward** — entrenamiento anclado por tramos, prueba out-of-sample y comparación contra la estrategia sin reoptimizar.
15. ✅ **Mapa de sensibilidad** — rejilla 2D de dos parámetros con lectura de meseta, métricas de riesgo y aplicación de una celda al editor sin guardar ni ejecutar.
16. ✅ **Import/export y enlaces compartidos** — JSON validado, descarga desde la ficha o el laboratorio y página pública de solo lectura con token hasheado y revocable.
17. ✅ **Buy & hold y rigor estadístico** — curva de referencia, PSR/DSR ajustados por muestra y número de pruebas, y proxy de PBO en el walk-forward del optimizador.
18. ✅ **Asistente de 5 pasos** — tres plantillas, mercado, temporalidad, riesgo, backtest y explicación en lenguaje llano.
19. ✅ **Exportación completa de la cuenta** — incluye copy, espejo, runner, Telegram y señales, redactando credenciales y tokens.
20. ✅ **PWA y móvil** — manifest, iconos, service worker con fallback offline y layouts usables en teléfono para dashboard y monitor.
21. ✅ **E2E con Playwright** — flujo de registro, verificación, laboratorio, guardado, backtest y despliegue dry sobre una base aislada.
22. ✅ **Observabilidad** — logs JSON, registro propio de errores en `ErrorLog` con aviso por email y página `/errores`, más Sentry opcional vía `onRequestError`.
23. ✅ **Caché persistente y cola** — velas en `Dataset`, `datasetId` en cada ejecución y semáforo para cálculos pesados con 503 si se satura.
24. ✅ **Paridad de i18n** — test que exige todas las claves en los cinco idiomas y limpieza de scripts temporales.
25. ✅ **Auto-update de escritorio** — `electron-updater`, publicación en hosting propio/R2/Blob/GitHub y aviso de reinicio.
26. ✅ **Integridad de datos** — migración `state_guards` con `CHECK` en Postgres y triggers en SQLite para suscripciones, monitores, trabajos, Telegram y eventos; `integrity-schema.cjs` se genera desde las migraciones.
27. ✅ **Blog multilingüe** — los cuatro artículos traducidos al inglés, portugués, francés, alemán e italiano.
28. ⏳ **Firma del instalador** — pendiente de certificado OV/EV o Azure Trusted Signing ([docs/firma-instalador.md](docs/firma-instalador.md)).
29. ⏳ **Alojamiento definitivo de los `.exe`** — hoy en GitHub Releases; a la espera de decidir hosting propio, R2 o plan de Vercel ([docs/alojamiento-instaladores.md](docs/alojamiento-instaladores.md)).
30. ⏳ **Alta fiscal y cobro** — datos legales, dominio propio y Stripe en modo live ([docs/legal/lanzamiento.md](docs/legal/lanzamiento.md)).

## Licencia

Privado. Todos los derechos reservados. El código no se distribuye ni se publica.

## Firma de los instaladores

Para que Windows no muestre el aviso de SmartScreen hace falta un certificado de
firma de código de una autoridad reconocida (OV/EV) o un servicio como Azure
Trusted Signing. Sin certificado, el instalador funciona, pero Windows muestra
«Windows protegió tu PC». Consulta [docs/firma-instalador.md](docs/firma-instalador.md)
y verifica siempre el SHA-512 publicado en `public/downloads/latest.yml`.

## Seguridad

No publiques vulnerabilidades en un issue abierto. Sigue [SECURITY.md](SECURITY.md).
