# Oryon Virtual Software Company (oficina 3D)

Oficina virtual en 3D para una empresa de desarrollo de software. Incluye:

- **Edificio navegable** (WASD + ratón, portales entre salas) con un **NPC por
  empleado**. Cada empleado es un puesto real: producto, diseño, frontend,
  backend, móvil, DevOps, QA, seguridad, datos/IA, quant, growth, ventas,
  soporte, finanzas, personas y documentación.
- **Un modelo de IA distinto por puesto**. El modelo se resuelve por petición:
  selector del escritorio → overrides del servidor → preset. Nada está cableado.
- **Sprint Studio**: describes una web, una app, un SaaS, una API o un bot y el
  Product Manager reparte el trabajo. Cada tarea la ejecuta el especialista y
  produce un artefacto real (PRD, wireframes, HTML/CSS completo, OpenAPI, tests,
  runbook…). El HTML se puede **previsualizar dentro de la app** y descargar.
- **Mesa Quant Crypto & Bolsa**: precios en vivo, indicadores calculados en el
  servidor (SMA, EMA, RSI, MACD, ATR, Bollinger, soportes/resistencias),
  análisis del analista IA, escenarios, invalidación y calculadora de posición.
- **Modo demo**: sin clave de IA la oficina sigue siendo navegable y muestra
  plantillas por puesto, además de datos de mercado reales.

> La oficina es una herramienta interna. No es asesoramiento financiero.

## Arranque rápido

Requisitos: Node 20+, navegador con WebGL 2.

```bash
# 1. Dependencias (solo la primera vez)
npm install
npm --prefix virtual-office install

# 2. Configura el proveedor de IA en .env (ver .env.example)
#    ORYON_AI_BASE_URL=https://api.openai.com/v1
#    ORYON_AI_API_KEY=sk-...

# 3. Arranca Next (API) + Vite (oficina 3D)
npm run dev:all
```

- Oficina: <http://localhost:3001>
- API/producto: <http://localhost:3000>

También puedes arrancarlos por separado:

```bash
npm run dev          # Next en 3000
npm run office:dev   # Vite en 3001
```

Si cambias el puerto del API, define `ORYON_API_URL` antes de arrancar la
oficina (Vite lo usa como destino del proxy `/api`).

## Cómo se elige el modelo de cada empleado

Prioridad al atender `/api/office/chat`:

1. `model` enviado por el cliente (selector del escritorio o matriz de modelos).
2. `ORYON_OFFICE_MODELS` (JSON por empleado o `"*"` global).
3. Modelo por defecto del puesto según `ORYON_OFFICE_MODEL_PRESET`.

```env
ORYON_OFFICE_MODEL_PRESET=mixed
ORYON_OFFICE_MODELS={"quant":"o3","ledger":"claude-sonnet-4","risk":"o4-mini","*":"gpt-4.1-mini"}
```

Presets incluidos:

| Preset | Modelos |
| --- | --- |
| `openai` (defecto) | gpt-4.1, gpt-4.1-mini, gpt-4o, gpt-4o-mini, o4-mini, o3 |
| `mixed` | añade claude-sonnet-4, gemini-2.5-pro, deepseek-v3.1, qwen3-coder, grok-3 |
| `copilot` | gpt-4.1, claude-sonnet-4, gpt-4o, gemini-2.5-pro, o4-mini, gpt-4.1-mini |
| `local` | llama3.3:70b, qwen2.5-coder:32b, deepseek-r1:32b, mistral-small:24b |

Los nombres deben existir en **tu** pasarela. Si un modelo no existe, el
escritorio muestra el error del proveedor y puedes cambiarlo en **Modelos IA**
sin tocar el servidor (se guarda en `localStorage`).

La pasarela debe ser compatible con `POST /chat/completions`:

- OpenAI, Azure OpenAI, OpenRouter, Together, Groq…
- Proxy local de Copilot: `npm run ai:proxy` → `http://localhost:4141/v1`
- Ollama: `http://localhost:11434/v1`
- LM Studio: `http://localhost:1234/v1`

## Rutas del API

| Ruta | Método | Qué hace |
| --- | --- | --- |
| `/api/office/company` | GET | Organigrama público, preset, catálogo de modelos, estado del proveedor |
| `/api/office/chat` | POST | Chat con un empleado; `deliverable`/`task` piden artefacto final |
| `/api/office/sprint` | POST | Plan de sprint (JSON validado; plantilla si la IA falla) |
| `/api/office/markets` | GET | Cotizaciones + sparkline (`market=crypto\|stocks`) |
| `/api/office/markets/analysis` | POST | Snapshot + indicadores + análisis IA/reglas |

Autorización: en desarrollo se permite siempre (igual que el resto de la API).
En producción se exige sesión de Oryon o la cabecera `x-oryon-office-token`
cuando `ORYON_OFFICE_TOKEN` está definido.

## Datos de mercado

- **Crypto**: Binance (`/api/v3/klines`), velas de 1h, 7 días.
- **Bolsa/ETF/índices**: Yahoo Finance (`/v8/finance/chart`), 1h, 1 mes.
- Los indicadores se calculan en servidor (`src/lib/office/markets.ts`), no los
  inventa el modelo.
- Sin IA, el análisis se genera con reglas deterministas
  (`fallbackAnalysis`): tendencia, RSI, ATR, soporte/resistencia, escenarios e
  invalidación. Se etiqueta como `reglas`.
- La calculadora de posición usa distancia real al stop:
  `unidades = (capital × riesgo%) / |entrada − stop|`.

Los proveedores públicos pueden limitar peticiones o cambiar su formato. Si un
activo falla, se marca como no disponible y el resto sigue funcionando.

## Estructura

```
src/app/api/office/            Rutas Next de la empresa
src/lib/office/
  company.ts                   Organigrama, presets y resolución de modelos
  llm.ts                       Cliente Chat Completions multi-modelo
  plan.ts                      Planes de sprint y plantillas por tipo
  markets.ts                   Velas, cotizaciones e indicadores
  market-analysis.ts           Análisis IA normalizado + fallback por reglas
  access.ts                    Sesión o token de oficina

virtual-office/src/
  components/office/           Capa de UI (dock, equipo, escritorios, sprint, mercados)
  components/3d/npcs/          NPCs interactivos por sala
  stores/office.ts             Estado de empresa, chats, sprint y mercados
  lib/office/                  Tipos y cliente HTTP
  styles/office.css            Estilos prefijados `oo-`
```

## Persistencia

- Overrides de modelos y watchlist: `localStorage` del navegador.
- Chats y artefactos del sprint: memoria de la sesión (se pierden al recargar).
- No hay migraciones de base de datos para la oficina.

## Problemas frecuentes

| Síntoma | Causa / solución |
| --- | --- |
| “No se pudo cargar la empresa” | El API no está en el 3000. Arranca `npm run dev` o usa `dev:all`. |
| “Modo demo” | Falta `ORYON_AI_API_KEY` (o la pasarela local no está arrancada). |
| `model_not_found` | El modelo no existe en tu pasarela. Cámbialo en **Modelos IA**. |
| 401 en producción | Inicia sesión o define `ORYON_OFFICE_TOKEN` y envía `x-oryon-office-token`. |
| Mercado vacío | Binance/Yahoo bloqueados por la red o rate limit. Reintenta. |
| Al escribir se cambia de sala | No debería: los atajos ignoran inputs. Si pasa, revisa `usePlayerControls`. |
| No veo NPCs | Falta cargar el organigrama; comprueba el estado del dock arriba a la derecha. |

## Límites conocidos

- Las respuestas no son streaming y el sprint ejecuta 2 tareas en paralelo.
- El plan y los artefactos no se guardan en servidor (exporta `.md`/`.json`).
- El HTML generado por un empleado se abre como blob: no se despliega solo.
- Los NPCs son representaciones simples (no avatares 3D importados).
- Datos de mercado con posible retraso; verifica en tu broker/exchange.
