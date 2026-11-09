import Link from "next/link";
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/docs",
    title: t("Documentación y API"),
    description: t(
      "Documentación para usuarios avanzados: formato de estrategia, API pública, autenticación, runner, webhooks, cuotas y límites de Oryon.",
    ),
    eyebrow: "documentación",
  });
}

const STRATEGY_EXAMPLE = `{
  "schemaVersion": 1,
  "name": "Cruce EMA 20/50",
  "description": "Tendencia clásica",
  "market": "crypto",
  "symbol": "BTCUSD",
  "timeframe": "1h",
  "direction": "both",
  "reverseOnOpposite": true,
  "indicators": [
    { "id": "ema_fast", "kind": "ema", "period": 20, "source": "close" },
    { "id": "ema_slow", "kind": "ema", "period": 50, "source": "close" }
  ],
  "entry": {
    "long": { "mode": "all", "conditions": [
      { "left": { "type": "indicator", "indicatorId": "ema_fast" },
        "op": "crossAbove",
        "right": { "type": "indicator", "indicatorId": "ema_slow" } }
    ] },
    "short": null
  },
  "exit": { "long": null, "short": null },
  "risk": { "positionSizePct": 10, "stopLossMode": "atr",
            "stopLossAtrMultiple": 2.5, "takeProfitMode": "atr",
            "takeProfitAtrMultiple": 4 },
  "costs": { "spreadPct": 0.01, "commissionPct": 0.02, "slippagePct": 0.01 }
}`;

const CURL_BACKTEST = `curl -X POST https://tu-dominio/api/backtest \\
  -H "Content-Type: application/json" \\
  -d '{"strategy": { ... }, "bars": 1500, "dataSource": "real"}'`;

const CURL_DEMO = `curl "https://tu-dominio/api/demo?preset=ema"`;

const CURL_STATUS = `curl https://tu-dominio/api/status`;

const RUNNER_REPORT = `curl -X POST https://tu-dominio/api/runner/report \\
  -H "Authorization: Bearer $ORYON_RUNNER_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"host":"mi-pc","account":"demo","equity":10000,"running":[]}'`;

const WEBHOOK_EXAMPLE = `POST https://tu-servidor/hook
Content-Type: application/json
X-Oryon-Event: order_rejected
X-Oryon-Signature: sha256=<hmac>

{
  "event": "order_rejected",
  "title": "Orden rechazada",
  "body": "EURUSD · ...",
  "severity": "warning",
  "url": "https://tu-dominio/operar/...",
  "timestamp": "2026-11-09T12:00:00.000Z",
  "data": {}
}`;

export default async function DocsPage() {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("documentación")}
          </p>
          <h1 className="mt-3 font-display text-[40px] leading-none tracking-tight text-ink">
            {t("API para usuarios avanzados")}
          </h1>
          <p className="mt-3 max-w-3xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Oryon es determinista por diseño. Puedes exportar estrategias, lanzar backtests desde otros scripts, consultar el estado del servicio o conectar tu propio runner. Aquí está el contrato mínimo.",
            )}
          </p>
          <p className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/confianza"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Metodología")}
            </Link>
            <Link
              href="/seguridad"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Seguridad")}
            </Link>
            <Link
              href="/estado"
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Estado")}
            </Link>
          </p>
        </header>

        <Block title={t("Formato de estrategia")}>
          <p>
            {t(
              "La estrategia es un JSON validado con Zod. Puedes exportarla desde la biblioteca o desde un enlace compartido. Campos clave: schemaVersion, name, market, symbol, timeframe, direction, indicators, entry, exit, risk y costs.",
            )}
          </p>
          <Code>{STRATEGY_EXAMPLE}</Code>
          <p>
            {t(
              "El motor rechaza referencias a indicadores inexistentes, ids duplicados y grupos de entrada vacíos. El mismo JSON se usa en backtest, cartera, despliegue y exportación MQL5.",
            )}
          </p>
        </Block>

        <Block title={t("Autenticación")}>
          <ul>
            <li>
              {t(
                "Web: cookie de sesión httpOnly `oryon_session`. Las mutaciones requieren Origin de confianza.",
              )}
            </li>
            <li>
              {t(
                "Runner/PC: `Authorization: Bearer <token>` o cabecera `x-oryon-runner`. El token se obtiene al emparejar el PC y en la web solo vive su hash.",
              )}
            </li>
            <li>
              {t(
                "No hay API keys de usuario. Si automatizas desde un script, inicia sesión y reutiliza la cookie o usa el token del runner para las rutas de runner.",
              )}
            </li>
            <li>
              {t(
                "Públicas sin sesión: backtest, walkforward, optimize, demo, status, shares y waitlist. Estrategias, cuenta, billing y runner requieren su credencial.",
              )}
            </li>
          </ul>
        </Block>

        <Block title={t("Backtest y demo")}>
          <p>
            {t(
              "POST /api/backtest acepta `strategy`, `bars`, `dataSource` (`real` o `synthetic`) y `trials`. Es público, pero tiene rate limit por IP. Si hay sesión, descuenta cuota de backtests del plan.",
            )}
          </p>
          <Code>{CURL_BACKTEST}</Code>
          <p>
            {t(
              "GET /api/demo?preset=ema|rsi|breakout devuelve un backtest real precargado y cacheado. No requiere cuenta.",
            )}
          </p>
          <Code>{CURL_DEMO}</Code>
        </Block>

        <Block title={t("Cartera y optimización")}>
          <ul>
            <li>
              {t(
                "POST /api/portfolio/backtest: `versionIds` (2–12), límites y `dataSource`. Requiere sesión y descuenta cuota de carteras.",
              )}
            </li>
            <li>
              {t(
                "POST /api/walkforward, /api/optimize y /api/optimize/sensitivity usan el mismo formato de estrategia y tienen rate limits más estrictos.",
              )}
            </li>
          </ul>
        </Block>

        <Block title={t("Runner y estado")}>
          <p>
            {t(
              "El PC reporta latido, despliegues y resultados del Strategy Tester. La web no habla directamente con MetaTrader.",
            )}
          </p>
          <Code>{RUNNER_REPORT}</Code>
          <p>
            {t(
              "GET /api/status es público y devuelve el estado de la web, la base de datos y los proveedores de datos. Ideal para monitores.",
            )}
          </p>
          <Code>{CURL_STATUS}</Code>
        </Block>

        <Block title={t("Webhooks de avisos")}>
          <p>
            {t(
              "Los avisos salientes pueden enviarse a un webhook. Si configuras un secreto, se firma el cuerpo con HMAC-SHA256 en `X-Oryon-Signature: sha256=...`.",
            )}
          </p>
          <Code>{WEBHOOK_EXAMPLE}</Code>
        </Block>

        <Block title={t("Cuotas y errores")}>
          <ul>
            <li>
              {t(
                "Cuando se supera una cuota, la API responde 402 con `{ ok:false, upgrade:true, plan, quota }`.",
              )}
            </li>
            <li>
              {t(
                "El rate limit por IP responde 429 con `Retry-After`. Los límites exactos están en Precios.",
              )}
            </li>
            <li>
              {t(
                "Los errores de validación responden 422 con `issues` legibles. No se guarda nada a medias.",
              )}
            </li>
          </ul>
        </Block>

        <Block title={t("Seguridad")} id="seguridad">
          <p>
            {t(
              "No hay secretos en el cliente. Las claves de IA se cifran en servidor, las sesiones se guardan como hash y el token del runner se compara contra su hash. CSP, HSTS, Origin checks y rate limit se aplican en el proxy.",
            )}
          </p>
          <p>
            {t("Para reportar una vulnerabilidad:")}{" "}
            <a
              href="mailto:hugo.losilla09@gmail.com?subject=Seguridad%20Oryon"
              className="text-accent hover:underline"
            >
              hugo.losilla09@gmail.com
            </a>
            .
          </p>
        </Block>

        <Block title={t("Exportar e importar")}>
          <p>
            {t(
              "GET /api/strategies/[id]/export?version=... descarga un JSON con `{ format, formatVersion, exportedAt, strategy }`. POST /api/strategies/import acepta ese JSON o una estrategia suelta y valida con el mismo esquema.",
            )}
          </p>
        </Block>

        <p className="mt-8 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
          {t(
            "La API puede cambiar antes de la versión 1.0. Si dependes de ella en producción, escríbenos y mantenemos compatibilidad para tu caso.",
          )}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

function Block({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-8 scroll-mt-24 border-b border-line/70 pb-7">
      <h2 className="font-display text-[26px] leading-tight text-ink">
        {title}
      </h2>
      <div className="mt-3 space-y-2 text-[12.5px] leading-[1.85] text-muted [&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.62em] [&_li]:before:h-1 [&_li]:before:w-1 [&_li]:before:rounded-full [&_li]:before:bg-accent-2/70">
        {children}
      </div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-2 overflow-x-auto rounded-xl border border-line bg-surface-2/60 p-4 font-mono text-[10.5px] leading-relaxed text-ink/85">
      <code>{children}</code>
    </pre>
  );
}
