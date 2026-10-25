# Oryon

Constructor de estrategias de trading con IA y laboratorio de backtesting
determinista. Forex y cripto. Sin ejecución real en el MVP.

> El rendimiento pasado no garantiza resultados futuros. Oryon es una
> herramienta de análisis, no asesoramiento financiero.

---

## Qué es y qué no es

**Sí hace:**

- Definir estrategias en un formato estructurado y validado
- Construir reglas de entrada y salida desde la interfaz (precio, indicadores, valores)
- Añadir y quitar indicadores (SMA, EMA, RSI, ATR) sin tocar código
- Ejecutar backtests deterministas con costes (spread, comisión, slippage)
- Usar velas reales de Binance (cripto) y Yahoo Finance (forex), sin clave de API
- Revertir posición en señal contraria, o ignorarla y esperar stop/objetivo
- Mostrar métricas separadas: retorno, drawdown, Sharpe, profit factor, exposición
- Guardar estrategias y versiones inmutables en base de datos
- Registrar cada backtest sobre la versión exacta que se ejecutó
- Comparar hasta 4 ejecuciones: curvas normalizadas y métricas con diferencias
- Analizar robustez con walk-forward y Monte Carlo
- Servir de base para que la IA proponga definiciones revisables

**No hace todavía:**

- Ejecución real ni gestión de credenciales de broker
- Autenticación: hay un único espacio local (`local@oryon.local`)
- Optimización de parámetros
- Puntuación única de "fiabilidad"

## Arrancar

```bash
npm install
npm run db:push   # crea prisma/dev.db (SQLite)
npm run dev
```

Abre http://localhost:3000. El laboratorio está en `/lab` y la biblioteca en
`/strategies`.

## Decisiones de arquitectura

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Modelo | Motor propio, estrategia como datos | Control total sobre versiones y métricas |
| Stack | Next.js 16 + TypeScript + Prisma | Un solo lenguaje, despliegue simple |
| Base de datos | SQLite en local, Postgres en producción | Cero instalación para desarrollar |
| Constructor | IA + bloques visuales | La IA propone, el editor valida |
| Mercados | Forex y cripto | Ambos desde el MVP |
| Ejecución | Backtest y simulación | Sin riesgo legal ni operativo al inicio |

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
    lab/page.tsx                Laboratorio (carga ?s=estrategia o ?v=versión)
    strategies/page.tsx         Biblioteca
    strategies/[id]/page.tsx    Historial de versiones y ejecuciones
    strategies/[id]/comparar/page.tsx  Comparador de ejecuciones
    api/backtest/route.ts       Motor de backtest
    api/walkforward/route.ts    Análisis por tramos contiguos
    api/ai/strategy/route.ts    Propuesta de estrategia con IA
    api/strategies/route.ts     Crear estrategia / nueva versión
    api/strategies/[id]/route.ts Borrar estrategia
    api/strategies/run/route.ts Registrar ejecución
    api/strategies/seed/route.ts Importar ejemplos
  components/
    StrategyLab.tsx       Editor + ejecución + guardado (cliente)
    AiStrategyDialog.tsx  Prompt, propuesta validada y aplicación al editor
    ExportMql5Dialog.tsx  Código MQL5, avisos, copiar y descargar
    ConditionEditor.tsx   Constructor de reglas (Y/O)
    EquityChart.tsx       Curva de equity en SVG
    ComparisonChart.tsx   Curvas normalizadas superpuestas
    ComparePicker.tsx     Selección de ejecuciones a comparar
    RobustnessPanel.tsx   Walk-forward y Monte Carlo
    ImportPresetsButton.tsx
    DeleteStrategyButton.tsx
    HeroPreview.tsx       Vista previa del hero
    Nav.tsx
  lib/
    db.ts                 Cliente Prisma (singleton)
    format.ts             Fechas y porcentajes en es-ES
    compare.ts            Límite y colores del comparador
    persistence/
      queries.ts          Lecturas (biblioteca, detalle, carga del lab)
      mutations.ts        Escrituras (guardar, registrar, borrar, sembrar)
    strategy/
      schema.ts           Modelo + validación (Zod)
      presets.ts          Estrategias de ejemplo
      describe.ts         Resumen legible de condiciones
      mql5.ts             Generador de expert advisors MQL5
    backtest/
      engine.ts           Motor determinista
      robustness.ts       Walk-forward y Monte Carlo
      indicators.ts       SMA, EMA, RSI, ATR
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
```

## Datos de mercado

| Mercado | Proveedor | Clave | Notas |
| --- | --- | --- | --- |
| Cripto | Binance (`/api/v3/klines`) | No | Paginado hasta 5.000 velas |
| Forex | Yahoo Finance (chart API) | No | API no oficial; 4h se agrupa desde 60m |

El laboratorio tiene un selector **Reales / Sintéticos**. Con `Reales`, si el
proveedor falla o devuelve menos de 30 velas, el motor cae al generador
sintético y devuelve un aviso visible en la interfaz: nunca muestra números
como si fueran de mercado sin decirlo. Las respuestas se cachean 5 minutos en
memoria del servidor.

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

## Exportación a MQL5

El laboratorio puede convertir la estrategia actual en un **expert advisor**
para MetaTrader 5 sin guardar ni ejecutar nada. El botón *Exportar a MQL5*
genera el código en el navegador a partir del mismo JSON que usan el editor y
el motor, y permite copiarlo o descargarlo como `.mq5`.

Qué incluye el EA:

- Indicadores creados con handles (`iMA`, `iRSI`, `iATR`) y buffers copiados
  una vez por vela.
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

Configuración (OpenAI o cualquier endpoint compatible):

| Variable | Alternativa | Por defecto |
| --- | --- | --- |
| `ORYON_AI_API_KEY` | `OPENAI_API_KEY` | — (salvo proveedor local) |
| `ORYON_AI_BASE_URL` | `OPENAI_BASE_URL` | `https://api.openai.com/v1` |
| `ORYON_AI_MODEL` | `OPENAI_MODEL` | `gpt-4o-mini` |

```bash
# .env
ORYON_AI_API_KEY=sk-...
# ORYON_AI_BASE_URL=https://api.openai.com/v1
# ORYON_AI_MODEL=gpt-4o-mini
```

Reinicia el servidor tras cambiar `.env`. Sin clave, el botón sigue visible y
explica qué falta; el resto del laboratorio funciona igual.

### Proveedores

Oryon usa el formato Chat Completions de OpenAI, así que sirve cualquier
endpoint compatible. Si la URL es local (`localhost` o `127.0.0.1`) no hace
falta clave.

| Proveedor | `ORYON_AI_BASE_URL` | `ORYON_AI_MODEL` | Clave |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | Sí |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` | Sí |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Sí |
| Ollama | `http://localhost:11434/v1` | `llama3.2` | No |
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

## Base de datos

Por defecto se usa **SQLite** (`prisma/dev.db`), sin instalar nada:

```bash
cp .env.example .env   # DATABASE_URL="file:./dev.db"
npm run db:push
npm run db:studio      # opcional, para inspeccionar
```

Para pasar a **Postgres**, cambia `provider` a `"postgresql"` en
`prisma/schema.prisma` y define `DATABASE_URL` con la cadena de conexión. Los
campos `Json` y las relaciones son compatibles con ambos motores.

### Cómo se guarda

- `Strategy` es el contenedor; `StrategyVersion` guarda la definición JSON
  completa. Editar **nunca** sobrescribe: crea la versión siguiente.
- `BacktestRun` apunta a una versión concreta y guarda métricas, curva de equity
  reducida y columnas desnormalizadas (retorno, drawdown, operaciones, win rate)
  para listar sin abrir el JSON.
- Un único usuario local (`local@oryon.local`) hasta que exista autenticación;
  el esquema ya es multiusuario.
- Las mutaciones van por **API routes** (`POST /api/strategies`,
  `POST /api/strategies/run`, `DELETE /api/strategies/:id`,
  `POST /api/strategies/seed`) y el cliente refresca con `router.refresh()`.
  Se evitó a propósito Server Actions: en este entorno la petición se ejecuta
  pero la promesa del cliente no se resuelve.

## Hoja de ruta

1. ✅ **Datos reales** — Binance (cripto) y Yahoo Finance (forex), con caché en memoria y fallback sintético avisado.
2. ✅ **Persistencia** — estrategias, versiones inmutables y ejecuciones en base de datos, vía API routes.
3. ✅ **Editor de condiciones** — reglas editables desde la UI, con Y/O, indicadores y valores.
4. ✅ **Generación con IA** — prompt → definición validada → revisión humana.
5. ✅ **Comparación** — hasta 4 ejecuciones con curvas normalizadas y métricas con diferencias.
6. ✅ **Robustez** — walk-forward por tramos y Monte Carlo sobre las operaciones.
7. ✅ **Exportación a MQL5** — expert advisor generado desde la definición, con avisos sobre las diferencias frente al motor propio.

## Licencia

Privado. Todos los derechos reservados.
