import Link from "next/link";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import {
  listAiProposals,
  type AiProposalStats,
  type AiProposalSummary,
} from "@/lib/ai/proposals";
import { AiSettingsPanel } from "@/components/AiSettingsPanel";
import { aiConfiguration, checkAiConnection } from "@/lib/ai/client";
import { aiSettingsView, resolveAiConfig, type AiSettingsView } from "@/lib/ai/config";
import { requireUser } from "@/lib/auth/session";
import {
  formatDateTime,
  formatNumber,
  formatPct,
  formatPrice,
} from "@/lib/format";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Operador IA") };
}

const ACTION: Record<string, { label: string; className: string }> = {
  long: {
    label: "Largo",
    className: "border-up/40 bg-up/10 text-up",
  },
  short: {
    label: "Corto",
    className: "border-down/40 bg-down/10 text-down",
  },
  wait: {
    label: "Esperar",
    className: "border-line bg-surface-2 text-muted",
  },
};

const STATUS: Record<string, { label: string; className: string }> = {
  wait: {
    label: "sin operación",
    className: "border-line bg-surface-2 text-muted",
  },
  open: {
    label: "esperando entrada",
    className: "border-accent-2/40 bg-accent-2/10 text-accent-2",
  },
  entered: {
    label: "en papel",
    className: "border-accent/40 bg-accent/10 text-accent",
  },
  hit_target: {
    label: "objetivo",
    className: "border-up/40 bg-up/10 text-up",
  },
  hit_stop: {
    label: "stop",
    className: "border-down/40 bg-down/10 text-down",
  },
  expired: {
    label: "caducada",
    className: "border-line bg-surface-2 text-muted",
  },
  untracked: {
    label: "sin seguimiento",
    className: "border-line bg-surface-2 text-muted/70",
  },
};

export default async function OperatorPage() {
  const t = await getT();
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("operador ia")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Propuestas y seguimiento")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t("Cada análisis del operador se guarda aquí. Las propuestas sobre datos reales se siguen en papel con las velas posteriores: si tocan objetivo o stop, queda registrado. No son órdenes.")}
            </p>
          </div>
          <Link
            href="/lab"
            className="self-start rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 sm:self-auto"
          >
            {t("Analizar un gráfico")}
          </Link>
        </header>

        <PageHelp
          title={t("Qué hace (y qué no hace) el operador IA")}
          intro={t("El operador lee el contexto de una estrategia y propone cambios en formato JSON. Tú decides si los aplicas; él nunca envía órdenes ni toca tu cuenta.")}
          items={[
            { title: t("Propone, no ejecuta"), body: t("Cada propuesta es una definición completa validada con el mismo esquema Zod del editor. Si no valida, se descarta.") },
            { title: t("Con contexto real"), body: t("Recibe indicadores, métricas del backtest y el histórico de operaciones para justificar el cambio. No inventa velas ni resultados.") },
            { title: t("Aplicar es tuyo"), body: t("Al aceptar, se crea una versión nueva en el laboratorio. Nada se sobrescribe y puedes volver atrás.") },
            { title: t("Límites"), body: t("Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.") },
          ]}
          note={t("Una propuesta de IA no es una garantía: pásala por backtest y walk-forward antes de desplegarla.")}
        />

        <Suspense fallback={<OperatorSkeleton />}>
          <ProposalList />
        </Suspense>
      </main>
    </>
  );
}

async function ProposalList() {
  const t = await getT();
  const user = await requireUser();
  const { proposals, stats } = await listAiProposals(user.id);
  const aiConfig = await resolveAiConfig(user.id);
  const ai = aiConfiguration(aiConfig);
  const aiOnline = ai.configured ? await checkAiConnection(aiConfig) : false;
  const settings = await aiSettingsView(user.id);

  return (
    <>
      <AiStatus ai={ai} online={aiOnline} settings={settings} />
      <Stats stats={stats} />

      {proposals.length === 0 ? (
        <section className="card-shadow-sm mt-6 rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
          <p className="font-display text-[24px] leading-tight text-ink">
            {t("Todavía no hay propuestas.")}
          </p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-[1.8] text-muted">
            {t("Ejecuta un backtest y pulsa «Analizar con IA» debajo del gráfico. La propuesta aparecerá aquí y se seguirá en papel.")}
          </p>
          <Link
            href="/lab"
            className="mt-5 inline-block rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Ir al laboratorio")}
          </Link>
        </section>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          {proposals.map((proposal) => (
            <ProposalCard key={proposal.id} proposal={proposal} />
          ))}
        </div>
      )}

      <p className="mt-8 border-t border-line pt-4 text-[10.5px] leading-relaxed text-muted/70">
        {t("Seguimiento orientativo sobre datos históricos y sin comisiones. No es asesoramiento financiero ni garantiza resultados futuros.")}
      </p>
    </>
  );
}

async function AiStatus({
  ai,
  online,
  settings,
}: {
  ai: ReturnType<typeof aiConfiguration>;
  online: boolean;
  settings: AiSettingsView;
}) {
  const t = await getT();

  if (!ai.configured) {
    return (
      <div className="mb-5 flex flex-col gap-3">
        <section className="rounded-xl border border-down/30 bg-down/5 px-5 py-4 text-[12px] leading-[1.7] text-down">
          <p className="font-medium">{t("Operador IA sin configurar")}</p>
          <p className="mt-1">
            {t(
              "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.",
            )}
          </p>
        </section>
        <AiSettingsPanel initial={settings} />
      </div>
    );
  }

  return (
    <div className="mb-5 flex flex-col gap-3">
      <section
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3 ${
          online
            ? "border-up/30 bg-up/5"
            : "border-accent-2/30 bg-accent-2/5"
        }`}
      >
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                online ? "bg-up" : "bg-accent-2"
              }`}
            />
            {online
              ? t("Operador IA disponible")
              : t("Operador IA configurado, sin conexión")}
          </p>
          {!online && ai.local ? (
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {t(
                "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.",
              )}
            </p>
          ) : null}
        </div>
        <p className="shrink-0 font-mono text-[10px] text-muted">
          {ai.model} · {ai.local ? t("proveedor local") : t("proveedor externo")}
          {ai.source === "user"
            ? ` · ${t("tu configuración")}`
            : ai.source === "auto"
              ? ` · ${t("detectado automáticamente")}`
              : null}
        </p>
      </section>

      <details className="group">
        <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition hover:text-accent">
          {t("Cambiar proveedor de IA")}
        </summary>
        <div className="mt-2">
          <AiSettingsPanel initial={settings} />
        </div>
      </details>
    </div>
  );
}

async function Stats({ stats }: { stats: AiProposalStats }) {
  const t = await getT();
  const items = [
    { label: t("Propuestas"), value: String(stats.total) },
    { label: t("Direccionales"), value: String(stats.directional) },
    { label: t("En papel"), value: String(stats.open) },
    {
      label: t("Acierto"),
      value:
        stats.hitRatePct === null
          ? "—"
          : `${formatNumber(stats.hitRatePct, 1)}%`,
      hint:
        stats.wins + stats.losses > 0
          ? `${stats.wins}/${stats.wins + stats.losses}`
          : undefined,
    },
    {
      label: t("Resultado medio"),
      value:
        stats.avgResultPct === null ? "—" : formatPct(stats.avgResultPct),
      tone:
        stats.avgResultPct === null
          ? undefined
          : stats.avgResultPct >= 0
            ? ("up" as const)
            : ("down" as const),
    },
  ];

  return (
    <section className="card-shadow-sm grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line/70 sm:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="bg-surface px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted/80">
            {t(item.label)}
          </p>
          <p
            className={`mt-2 font-mono text-[19px] leading-none ${
              item.tone === "up"
                ? "text-up"
                : item.tone === "down"
                  ? "text-down"
                  : "text-ink"
            }`}
          >
            {item.value}
          </p>
          {t(item.hint ?? "") ? (
            <p className="mt-1 font-mono text-[10px] text-muted/60">
              {t(item.hint ?? "")}
            </p>
          ) : null}
        </div>
      ))}
    </section>
  );
}

async function ProposalCard({ proposal }: { proposal: AiProposalSummary }) {
  const t = await getT();
  const action = ACTION[proposal.action] ?? ACTION.wait;
  const status = STATUS[proposal.status] ?? STATUS.expired;
  const isDirectional = proposal.action !== "wait";

  return (
    <article className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-5 py-3.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            {formatDateTime(proposal.createdAt)}
          </span>
          <span className="font-mono text-[11px] text-ink">
            {proposal.symbol} · {proposal.timeframe}
          </span>
          <span
            className={`font-mono text-[9px] uppercase tracking-[0.12em] ${
              proposal.dataSource === "real" ? "text-accent" : "text-accent-2"
            }`}
          >
            {proposal.dataSource === "real"
              ? `real · ${proposal.provider}`
              : t("sintéticos")}
          </span>
          {proposal.model ? (
            <span className="font-mono text-[9px] text-muted/60">
              {proposal.model}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] ${action.className}`}
          >
            {t(action.label)}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] ${status.className}`}
          >
            {t(status.label)}
          </span>
        </div>
      </header>

      <div className="grid gap-4 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          {isDirectional ? (
            <dl className="flex flex-wrap gap-x-7 gap-y-2 font-mono text-[11px]">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.12em] text-muted/70">
                  {t("entrada")}
                </dt>
                <dd className="mt-0.5 text-accent">
                  {proposal.entry === null ? "—" : formatPrice(proposal.entry)}
                </dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.12em] text-muted/70">
                  {t("stop")}
                </dt>
                <dd className="mt-0.5 text-down">
                  {proposal.stop === null ? "—" : formatPrice(proposal.stop)}
                </dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.12em] text-muted/70">
                  {t("objetivo")}
                </dt>
                <dd className="mt-0.5 text-up">
                  {proposal.target === null ? "—" : formatPrice(proposal.target)}
                </dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.12em] text-muted/70">
                  {t("confianza")}
                </dt>
                <dd className="mt-0.5 text-ink/80">{proposal.confidence}%</dd>
              </div>
            </dl>
          ) : null}

          {proposal.rationale ? (
            <p className="mt-3 line-clamp-3 text-[12.5px] leading-[1.75] text-ink/80">
              {proposal.rationale}
            </p>
          ) : null}

          {proposal.invalidation ? (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                {t("se invalida si")}
              </span>
              {proposal.invalidation}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          {proposal.exitPct !== null ? (
            <>
              <p
                className={`font-mono text-[22px] leading-none ${
                  proposal.exitPct >= 0 ? "text-up" : "text-down"
                }`}
              >
                {formatPct(proposal.exitPct)}
              </p>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
                {t("salida")}{" "}
                {proposal.exitPrice === null
                  ? "—"
                  : formatPrice(proposal.exitPrice)}
              </p>
            </>
          ) : (
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/50">
              {proposal.status === "untracked"
                ? t("datos sintéticos")
                : proposal.status === "wait"
                  ? t("sin operación")
                  : t("pendiente")}
            </p>
          )}

          {proposal.strategyId ? (
            <Link
              href={`/strategies/${proposal.strategyId}`}
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-accent transition hover:underline"
            >
              {t("ver estrategia →")}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function OperatorSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-24 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-32 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-32 animate-pulse rounded-xl bg-surface-2" />
    </div>
  );
}
