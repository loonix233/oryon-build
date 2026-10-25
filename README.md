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
- Mostrar métricas separadas: retorno, drawdown, Sharpe, profit factor, exposición
- Versionar estrategias sin sobrescribir
- Servir de base para que la IA proponga definiciones revisables

**No hace todavía:**

- Ejecución real ni gestión de credenciales de broker
- Datos de mercado reales (usa un generador sintético determinista)
- Optimización de parámetros ni walk-forward
- Puntuación única de "fiabilidad"

## Arrancar

```bash
npm install
npm run dev
```

Abre http://localhost:3000. El laboratorio está en `/lab`.

## Decisiones de arquitectura

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Modelo | Motor propio, estrategia como datos | Control total sobre versiones y métricas |
| Stack | Next.js 16 + TypeScript + Postgres | Un solo lenguaje, despliegue simple |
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
    page.tsx              Landing
    lab/page.tsx          Laboratorio
    strategies/page.tsx   Biblioteca
    api/backtest/route.ts API del motor
  components/
    StrategyLab.tsx       Editor + ejecución (cliente)
    ConditionEditor.tsx   Constructor de reglas (Y/O)
    EquityChart.tsx       Curva de equity en SVG
    HeroPreview.tsx       Vista previa del hero
    Nav.tsx
  lib/
    strategy/
      schema.ts           Modelo + validación (Zod)
      presets.ts          Estrategias de ejemplo
    backtest/
      engine.ts           Motor determinista
      indicators.ts       SMA, EMA, RSI, ATR
      metrics.ts          Métricas agregadas
      types.ts
    market/
      types.ts            Velas, temporalidades
      synthetic.ts        Generador de datos de prueba
prisma/
  schema.prisma           Modelo de persistencia
```

## Reglas del motor

- Las señales se evalúan con el cierre de la vela `i` y se ejecutan a ese cierre.
- Stop y objetivo se comprueban en el rango de la vela; si ambos se tocan, gana el stop.
- Una sola posición abierta a la vez.
- Los costes se aplican al entrar y al salir.
- El resultado es reproducible: mismos datos + misma estrategia = mismo resultado.

## Base de datos (opcional en esta fase)

1. Copia `.env.example` a `.env` y define `DATABASE_URL`.
2. `npm run db:push` para crear el esquema.
3. `npm run db:studio` para inspeccionar.

El modelo ya separa `Strategy` de `StrategyVersion`: editar crea una versión
nueva y los backtests apuntan a una versión concreta.

## Hoja de ruta

1. **Datos reales** — proveedor de velas para forex y cripto, con caché en `Dataset`.
2. **Persistencia** — server actions para crear estrategias y versiones.
3. ✅ **Editor de condiciones** — reglas editables desde la UI, con Y/O, indicadores y valores.
4. **Generación con IA** — prompt → definición validada → revisión humana.
5. **Comparación** — varias versiones en el mismo gráfico.
6. **Walk-forward y Monte Carlo** — antes de cualquier puntuación resumen.
7. **Exportación a MQL5** — solo después de que el motor propio sea fiable.

## Licencia

Privado. Todos los derechos reservados.
