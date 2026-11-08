/**
 * Entregables deterministas para el modo demo.
 *
 * Sin proveedor de IA, el Sprint Studio sigue produciendo artefactos útiles:
 * una landing HTML real, un OpenAPI, un PRD, un plan de QA, un runbook o una
 * ficha de estrategia. No sustituyen a un modelo, pero permiten probar el flujo
 * completo y ver el resultado en el navegador.
 */

import type { OfficeEmployee } from "@/lib/office/company";

export interface OfflineTask {
  title?: string;
  deliverable?: string;
  instructions?: string;
  plan?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function projectTitle(task?: OfflineTask): string {
  const first = task?.plan?.split("\n")[0]?.trim() || task?.title || "Proyecto Oryon";
  const name = first.split(" — ")[0].trim();
  return (name || first).slice(0, 60);
}

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || "recurso";
}

function landingHtml(employee: OfficeEmployee, task?: OfflineTask, ask?: string): string {
  const title = escapeHtml(projectTitle(task));
  const brief = escapeHtml((task?.instructions ?? ask ?? "Primera versión de la web.").slice(0, 260));
  const ensure = escapeHtml(employee.name);

  return `<!-- Generado en modo demo por ${ensure} · Oryon Software Company -->
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${brief}" />
<style>
  :root { --bg:#070c16; --panel:#0d1626; --line:#1e293b; --text:#e2e8f0; --muted:#94a3b8; --accent:#10b981; --accent-2:#34d399; }
  * { box-sizing:border-box; }
  html,body { margin:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif; line-height:1.6; }
  a { color:inherit; }
  .wrap { width:min(1080px,92vw); margin:0 auto; }
  header { position:sticky; top:0; z-index:10; background:rgba(7,12,22,.85); backdrop-filter:blur(10px); border-bottom:1px solid var(--line); }
  nav { display:flex; align-items:center; justify-content:space-between; height:64px; }
  .brand { font-weight:800; letter-spacing:.12em; color:var(--accent); font-family:ui-monospace,Menlo,monospace; }
  nav a { color:var(--muted); text-decoration:none; font-size:14px; margin-left:18px; }
  nav a:hover { color:var(--text); }
  .hero { padding:96px 0 72px; text-align:center; background:radial-gradient(60% 60% at 50% 0%, rgba(16,185,129,.18), transparent 70%); }
  .eyebrow { display:inline-block; padding:6px 12px; border:1px solid rgba(16,185,129,.4); border-radius:999px; color:var(--accent-2); font-size:12px; letter-spacing:.12em; text-transform:uppercase; }
  h1 { font-size:clamp(2rem,5vw,3.6rem); line-height:1.08; letter-spacing:-.03em; margin:20px 0 14px; }
  .lead { color:var(--muted); font-size:clamp(1rem,1.6vw,1.2rem); max-width:640px; margin:0 auto 28px; }
  .cta { display:inline-flex; gap:10px; flex-wrap:wrap; justify-content:center; }
  .btn { display:inline-block; padding:12px 20px; border-radius:10px; border:1px solid var(--line); background:var(--panel); color:var(--text); text-decoration:none; font-weight:600; }
  .btn-primary { background:linear-gradient(180deg,var(--accent-2),var(--accent)); color:#04120c; border-color:var(--accent); }
  section { padding:64px 0; border-top:1px solid var(--line); }
  h2 { font-size:clamp(1.4rem,2.6vw,2rem); margin:0 0 10px; letter-spacing:-.02em; }
  .sub { color:var(--muted); margin:0 0 28px; }
  .grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); }
  .card { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:20px; }
  .card h3 { margin:0 0 8px; font-size:16px; }
  .card p { margin:0; color:var(--muted); font-size:14px; }
  .price { font-size:34px; font-weight:800; margin:8px 0; }
  .price small { font-size:13px; color:var(--muted); font-weight:400; }
  ul.checks { list-style:none; padding:0; margin:14px 0 0; display:grid; gap:8px; font-size:14px; color:var(--muted); }
  ul.checks li::before { content:"✓"; color:var(--accent); margin-right:8px; }
  details { border:1px solid var(--line); border-radius:10px; padding:14px 16px; margin-bottom:10px; background:var(--panel); }
  summary { cursor:pointer; font-weight:600; }
  details p { color:var(--muted); margin:10px 0 0; }
  form { display:grid; gap:12px; max-width:520px; }
  input, textarea { width:100%; padding:12px 14px; border-radius:10px; border:1px solid var(--line); background:#050a12; color:var(--text); font:inherit; }
  footer { padding:28px 0 40px; color:var(--muted); font-size:13px; border-top:1px solid var(--line); }
  .demo-tag { position:fixed; bottom:14px; right:14px; padding:6px 10px; border-radius:8px; border:1px solid rgba(251,191,36,.45); background:rgba(251,191,36,.1); color:#fbbf24; font-size:11px; font-family:ui-monospace,monospace; }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <nav>
      <span class="brand">ORYON</span>
      <div><a href="#features">Producto</a><a href="#precios">Precios</a><a href="#faq">FAQ</a></div>
    </nav>
  </div>
</header>

<main>
  <div class="hero wrap">
    <span class="eyebrow">Lanzamiento · ${title}</span>
    <h1>${title}</h1>
    <p class="lead">${brief}</p>
    <div class="cta">
      <a class="btn btn-primary" href="#contacto">Empezar ahora</a>
      <a class="btn" href="#features">Ver cómo funciona</a>
    </div>
  </div>

  <section id="features">
    <div class="wrap">
      <h2>Todo lo importante, sin ruido</h2>
      <p class="sub">Tres piezas claras: producto, datos y entrega.</p>
      <div class="grid">
        <article class="card"><h3>01 · Problema</h3><p>Un flujo concreto, un usuario concreto y una métrica que se puede medir desde el primer día.</p></article>
        <article class="card"><h3>02 · Producto</h3><p>Onboarding guiado, estados vacíos útiles y una acción principal que no compite con nada.</p></article>
        <article class="card"><h3>03 · Confianza</h3><p>Resultados verificables, límites explícitos y datos a la vista. Sin promesas que no se puedan sostener.</p></article>
      </div>
    </div>
  </section>

  <section id="precios">
    <div class="wrap">
      <h2>Precios</h2>
      <p class="sub">Empieza pequeño y escala cuando los números lo justifiquen.</p>
      <div class="grid">
        <article class="card"><h3>Starter</h3><div class="price">0 €<small>/mes</small></div><p>Para validar la idea.</p><ul class="checks"><li>1 proyecto</li><li>Comunidad</li><li>Exportación</li></ul></article>
        <article class="card" style="border-color:rgba(16,185,129,.55)"><h3>Pro</h3><div class="price">29 €<small>/mes</small></div><p>Para equipos que ya entregan.</p><ul class="checks"><li>Proyectos ilimitados</li><li>Historial</li><li>Soporte prioritario</li></ul></article>
        <article class="card"><h3>Business</h3><div class="price">99 €<small>/mes</small></div><p>Para operar con garantías.</p><ul class="checks"><li>SLA</li><li>SSO</li><li>Auditoría</li></ul></article>
      </div>
    </div>
  </section>

  <section id="faq">
    <div class="wrap">
      <h2>Preguntas frecuentes</h2>
      <p class="sub">Sin letra pequeña.</p>
      <details open><summary>¿Hay permanencia?</summary><p>No. Puedes cancelar y exportar tus datos cuando quieras.</p></details>
      <details><summary>¿Cómo se mide el éxito?</summary><p>Con una métrica principal acordada antes de construir. Si no se mueve, se revisa la hipótesis.</p></details>
      <details><summary>¿Es asesoramiento financiero?</summary><p>No. El contenido es educativo e informativo; verifica siempre los datos en tu proveedor.</p></details>
    </div>
  </section>

  <section id="contacto">
    <div class="wrap">
      <h2>Pide acceso</h2>
      <p class="sub">Te avisamos cuando abramos el siguiente grupo.</p>
      <form onsubmit="event.preventDefault(); this.querySelector('button').textContent='¡Gracias! Te avisamos.';">
        <input type="email" placeholder="tu@correo.com" required />
        <textarea rows="3" placeholder="¿Qué quieres construir?"></textarea>
        <button class="btn btn-primary" type="submit">Solicitar acceso</button>
      </form>
    </div>
  </section>
</main>

<footer>
  <div class="wrap">© ${new Date().getFullYear()} ${title}. Hecho con Oryon Software Company.</div>
</footer>
<span class="demo-tag">DEMO</span>
</body>
</html>`;
}

function prd(employee: OfficeEmployee, task?: OfflineTask, ask?: string): string {
  const title = projectTitle(task);
  return `# PRD · ${title}

**Responsable:** ${employee.name} (${employee.role})
**Estado:** borrador para revisión
**Fuente:** ${task?.instructions ?? ask ?? "Encargo del sprint"}

## 1. Problema
Describe el problema en una frase que un cliente reconocería. Incluye la alternativa actual y por qué es cara o lenta.

## 2. Usuario y contexto
- **Usuario principal:** [segmento]
- **Momento de uso:** [cuándo y dónde]
- **Job to be done:** [verbo + objeto + resultado]

## 3. Propuesta de valor
Una frase: para [usuario] que [necesidad], [producto] ofrece [beneficio] a diferencia de [alternativa].

## 4. Alcance de la primera versión
- [ ] Flujo A: [pasos]
- [ ] Flujo B: [pasos]
- [ ] Estado vacío, error y carga
- [ ] Analítica de la métrica principal

## 5. Fuera de alcance
- [ ] [Qué NO se construye todavía y por qué]

## 6. Criterios de aceptación
1. Dado [contexto], cuando [acción], entonces [resultado observable].
2. Dado [contexto], cuando [acción], entonces [resultado observable].

## 7. Métrica de éxito
- **Métrica norte:** [una sola]
- **Umbral mínimo:** [valor]
- **Ventana:** [7/30 días]

## 8. Riesgos y supuestos
| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| [riesgo] | [alto/medio/bajo] | [acción] |

## 9. Siguiente paso
Revisar este PRD con Diseño y Backend; congelar alcance y abrir tareas del sprint.`;
}

function designDoc(employee: OfficeEmployee, task?: OfflineTask): string {
  return `# Wireframe y sistema visual · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Flujo principal (texto)
1. **Entrada:** titular + subtítulo + CTA. Una sola acción compite por atención.
2. **Prueba:** 3 tarjetas con problema → resultado. Sin párrafos largos.
3. **Detalle:** cómo funciona en 3 pasos, con expectativa de tiempo y coste.
4. **Confianza:** FAQ con las 5 objeciones reales.
5. **Cierre:** CTA repetido + formulario de 2 campos.

## Jerarquía
- H1 único (propuesta de valor).
- H2 por sección, máximo 6.
- Texto base 16–18 px, interlineado 1.6, ancho 65–75 caracteres.
- Contraste AA mínimo 4.5:1.

## Tokens
\`\`\`css
:root {
  --bg: #070c16;
  --surface: #0d1626;
  --line: #1e293b;
  --text: #e2e8f0;
  --muted: #94a3b8;
  --accent: #10b981;
  --radius: 14px;
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px;
  --space-4: 16px; --space-6: 24px; --space-8: 32px;
}
\`\`\`

## Estados obligatorios
- Vacío con siguiente acción.
- Carga con esqueleto (no spinner infinito).
- Error con reintento y mensaje humano.
- Éxito con confirmación y siguiente paso.

## Accesibilidad
- Navegación completa con teclado.
- Foco visible.
- Etiquetas en formularios.
- No depender solo del color.`;
}

function qaPlan(employee: OfficeEmployee, task?: OfflineTask): string {
  return `# Plan de pruebas · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Matriz de riesgo
| Área | Riesgo | Prioridad | Pruebas |
| --- | --- | --- | --- |
| Flujo principal | Bloquea la conversión | Alta | E2E feliz + errores |
| Formularios | Pérdida de leads | Alta | Validación, doble envío |
| Responsive | Mala experiencia móvil | Media | 360/768/1280 |
| Accesibilidad | Exclusión de usuarios | Media | Teclado + contraste |
| Rendimiento | Abandono | Media | LCP < 2.5 s |

## Casos E2E
1. **Dado** un visitante nuevo, **cuando** envía el formulario con datos válidos, **entonces** ve confirmación y se registra el lead.
2. **Dado** un email inválido, **cuando** envía, **entonces** ve error junto al campo y no se envía.
3. **Dado** una red lenta, **cuando** carga, **entonces** hay esqueleto y no hay saltos de layout.

## Criterio de salida
- 0 defectos críticos abiertos.
- Todos los casos de prioridad alta ejecutados.
- LCP < 2.5 s en 4G simulada.
- Formulario probado en Chrome, Firefox y Safari móvil.`;
}

function runbook(employee: OfficeEmployee, task?: OfflineTask): string {
  return `# Runbook de entrega · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Pre-flight
- [ ] Variables de entorno definidas y documentadas.
- [ ] Build de producción reproducible.
- [ ] Migraciones revisadas y con rollback.
- [ ] Healthcheck y logs configurados.

## Despliegue
1. Ejecutar tests y build.
2. Publicar en entorno de preview.
3. Smoke test: home, formulario, enlaces, 404.
4. Promover a producción con ventana acordada.
5. Verificar métricas y errores durante 15 minutos.

## Rollback
- Revertir al despliegue anterior.
- Restaurar migración si aplica.
- Comunicar en el canal de incidentes.
- Abrir post-mortem en 48 h.

## Observabilidad
| Señal | Umbral | Acción |
| --- | --- | --- |
| Errores 5xx | > 1 % en 5 min | Rollback |
| p95 latencia | > 800 ms | Revisar cuello de botella |
| Conversión | -30 % vs. día anterior | Revisar formulario |

## Seguridad
- Secretos solo en el gestor, nunca en el repo.
- Permisos mínimos.
- Backup verificado.`;
}

function quantDoc(employee: OfficeEmployee, task?: OfflineTask): string {
  return `# Ficha quant · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

> Documento educativo. No es asesoramiento financiero.

## Hipótesis
Existe una ineficiencia [describir] en [activo/timeframe] que se puede capturar con [regla] sin asumir riesgo desproporcionado.

## Reglas
- **Universo:** [BTC/USDT, ETH/USDT / acciones]
- **Timeframe:** 1h, confirmación en 4h.
- **Entrada:** [condición medible]
- **Salida:** [regla y stop]
- **Filtros:** liquidez mínima, spread máximo, evitar eventos macro.

## Riesgo
- Riesgo por operación: 0,5–1 % del capital.
- Pérdida diaria máxima: 2 %.
- Drawdown máximo tolerado: 12 %.
- Correlación máxima entre posiciones abiertas: 0,6.

## Backtest reproducible
1. Datos: fuente, periodo y ajuste por splits/dividendos.
2. Costes: comisión + spread + slippage.
3. Validación: walk-forward con 70/30 y sin reoptimizar en test.
4. Métricas: CAGR, Sharpe, Sortino, max drawdown, hit rate, profit factor.

## Criterios de invalidación
- Menos de 100 operaciones: muestra insuficiente.
- Sharpe out-of-sample < 0.5.
- Max drawdown > límite definido.
- Cambio estructural del mercado sin revalidación.

## Checklist antes de operar
- [ ] Tesis escrita e invalidación definida.
- [ ] Tamaño calculado por riesgo real al stop.
- [ ] Calendario macro revisado.
- [ ] Plan para caída de conexión.`;
}

function genericDeliverable(employee: OfficeEmployee, task?: OfflineTask, ask?: string): string {
  return `# ${task?.deliverable ?? employee.deliverables[0]} · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Contexto
${task?.instructions ?? ask ?? employee.bio}

## Entregable
1. **Decisión:** qué se propone y por qué.
2. **Alcance:** qué incluye y qué no.
3. **Detalle:** pasos, tablas o código según el puesto.
4. **Riesgos:** qué puede fallar y cómo se detecta.
5. **Siguiente paso:** quién hace qué y cuándo.

## Supuestos
- [Supuesto 1]
- [Supuesto 2]

## Checklist
- [ ] Revisado con el departamento dependiente.
- [ ] Métrica de éxito definida.
- [ ] Documentado en el repositorio.`;
}

/** Devuelve un artefacto completo y determinista para la tarea. */
export function offlineDeliverable(
  employee: OfficeEmployee,
  task?: OfflineTask,
  ask?: string,
): string {
  switch (employee.department) {
    case "frontend":
      return ["```html", landingHtml(employee, task, ask), "```"].join("\n");
    case "product":
    case "direction":
      return prd(employee, task, ask);
    case "design":
      return designDoc(employee, task);
    case "qa":
      return qaPlan(employee, task);
    case "devops":
      return runbook(employee, task);
    case "quant":
      return quantDoc(employee, task);
    case "backend":
      return `# Contrato de API · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

\`\`\`yaml
openapi: 3.1.0
info:
  title: ${projectTitle(task)}
  version: 0.1.0
servers:
  - url: https://api.example.com
paths:
  /health:
    get:
      summary: Estado del servicio
      responses:
        "200": { description: OK }
  /${slug(projectTitle(task))}:
    get:
      summary: Lista paginada
      parameters:
        - { name: cursor, in: query, schema: { type: string } }
        - { name: limit, in: query, schema: { type: integer, maximum: 100 } }
      responses:
        "200":
          description: Lista
          content:
            application/json:
              schema:
                type: object
                properties:
                  items: { type: array, items: { $ref: "#/components/schemas/Item" } }
                  nextCursor: { type: string, nullable: true }
    post:
      summary: Crea un recurso
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/ItemInput" }
      responses:
        "201": { description: Creado }
        "422": { description: Validación }
components:
  schemas:
    Item:
      type: object
      required: [id, name, createdAt]
      properties:
        id: { type: string }
        name: { type: string }
        createdAt: { type: string, format: date-time }
    ItemInput:
      type: object
      required: [name]
      properties:
        name: { type: string, minLength: 1, maxLength: 120 }
\`\`\`

## Notas de implementación
- Validación en servidor con Zod/Pydantic, nunca solo en cliente.
- Errores con código estable y mensaje humano.
- Idempotencia en POST mediante cabecera \`Idempotency-Key\`.
- Rate limit por usuario y por IP.`;
    case "security":
      return `# Threat model · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Activos
- Cuentas y sesiones.
- Datos de clientes.
- Secretos de integración.

## Amenazas
| Amenaza | Vector | Impacto | Mitigación |
| --- | --- | --- | --- |
| Robo de sesión | XSS | Alto | CSP, cookies HttpOnly/Secure, sanitización |
| Enumeración | Respuestas distintas | Medio | Respuestas uniformes y rate limit |
| Escalada | IDOR | Alto | Autorización por recurso, tests |
| Fuga de secretos | Repo/logs | Crítico | Gestor de secretos, escaneo CI |

## Checklist
- [ ] HTTPS y HSTS.
- [ ] Cookies SameSite=Lax/Strict.
- [ ] Auditoría de dependencias en CI.
- [ ] Plan de respuesta y contacto.`;
    case "growth":
      return `# Plan de lanzamiento · ${projectTitle(task)}

**Responsable:** ${employee.name} (${employee.role})

## Audiencia y mensaje
- **Quién:** [segmento]
- **Dolor:** [problema]
- **Promesa:** [beneficio medible]
- **Prueba:** [dato o demo]

## Canales (30 días)
| Canal | Acción | Coste | Métrica |
| --- | --- | --- | --- |
| Orgánico | 4 posts útiles | 0 € | Visitas |
| Email | Lista de espera | 0 € | Open/CTR |
| Paid | Retargeting 7 días | 300 € | CPA |

## Experimento
Hipótesis: [si cambiamos X, la conversión sube Y %].
Duración: 14 días. Muestra mínima: [n]. Criterio: [umbral].`;
    default:
      return genericDeliverable(employee, task, ask);
  }
}
