"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface JournalEntryFormValue {
  id: string;
  symbol: string;
  side: string;
  setup: string;
  tags: string;
  notes: string;
  lesson: string;
  screenshotUrl: string;
  screenshotAlt: string;
  pnl: number | null;
  pnlPct: number | null;
  openedAt: string | null;
  closedAt: string | null;
  rating: number | null;
  deploymentId: string | null;
  orderId: string | null;
  strategyId: string | null;
  versionId: string | null;
}

function toLocalInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isoOrNull(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function numberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

const MAX_SCREENSHOT_SIDE = 1_600;

/** Reduce la captura y la guarda como WebP para que ocupe mucho menos. */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_SCREENSHOT_SIDE / Math.max(image.width, image.height),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Sin contexto 2D");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/webp", 0.82));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Imagen no válida"));
    };

    image.src = url;
  });
}

export function JournalForm({
  entry,
  defaults,
}: {
  entry?: JournalEntryFormValue | null;
  defaults?: Partial<JournalEntryFormValue>;
}) {
  const t = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const source = { ...defaults, ...entry };
  const editing = Boolean(entry);

  const [symbol, setSymbol] = useState(source.symbol ?? "");
  const [side, setSide] = useState(source.side ?? "");
  const [setup, setSetup] = useState(source.setup ?? "");
  const [tags, setTags] = useState(source.tags ?? "");
  const [pnl, setPnl] = useState(
    source.pnl !== null && source.pnl !== undefined ? String(source.pnl) : "",
  );
  const [pnlPct, setPnlPct] = useState(
    source.pnlPct !== null && source.pnlPct !== undefined
      ? String(source.pnlPct)
      : "",
  );
  const [openedAt, setOpenedAt] = useState(toLocalInput(source.openedAt ?? null));
  const [closedAt, setClosedAt] = useState(toLocalInput(source.closedAt ?? null));
  const [rating, setRating] = useState(source.rating ?? 0);
  const [notes, setNotes] = useState(source.notes ?? "");
  const [lesson, setLesson] = useState(source.lesson ?? "");
  const [screenshotUrl, setScreenshotUrl] = useState(source.screenshotUrl ?? "");
  const [screenshotAlt, setScreenshotAlt] = useState(source.screenshotAlt ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMessage, setOkMessage] = useState<string | null>(null);

  // Al pulsar «Editar» el formulario se remonta con los datos de la entrada:
  // se lleva la vista hasta él para que se vea lo que se está editando.
  useEffect(() => {
    if (!editing) return;
    const form = document.getElementById("journal-form");
    form?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editing]);

  async function pickFile(file: File | null): Promise<void> {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(t("El archivo no es una imagen."));
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    try {
      // Se reduce y se convierte a WebP antes de guardarla: la captura viaja
      // y se almacena mucho más pequeña, y la lista del diario pesa menos.
      const compressed = await compressImage(file);
      if (compressed.length > 420_000) {
        setError(t("La captura debe pesar menos de 420 KB."));
        if (fileRef.current) fileRef.current.value = "";
        return;
      }
      setScreenshotUrl(compressed);
      if (!screenshotAlt) setScreenshotAlt(file.name);
    } catch {
      setError(t("No se pudo leer la captura."));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setOkMessage(null);

    const body = {
      symbol: symbol.trim().toUpperCase(),
      side,
      setup: setup.trim(),
      tags,
      notes,
      lesson,
      screenshotUrl,
      screenshotAlt: screenshotAlt.trim(),
      pnl: numberOrNull(pnl),
      pnlPct: numberOrNull(pnlPct),
      openedAt: isoOrNull(openedAt),
      closedAt: isoOrNull(closedAt),
      rating: rating > 0 ? rating : null,
      deploymentId: source.deploymentId ?? null,
      orderId: source.orderId ?? null,
      strategyId: source.strategyId ?? null,
      versionId: source.versionId ?? null,
    };

    try {
      const response = await fetch(
        editing ? `/api/journal/${entry!.id}` : "/api/journal",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo guardar la entrada."));
        return;
      }

      if (editing) {
        router.push("/diario");
        router.refresh();
        return;
      }

      setOkMessage(t("Entrada guardada en el diario."));
      setSymbol("");
      setSide("");
      setSetup("");
      setTags("");
      setPnl("");
      setPnlPct("");
      setOpenedAt("");
      setClosedAt("");
      setRating(0);
      setNotes("");
      setLesson("");
      setScreenshotUrl("");
      setScreenshotAlt("");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch {
      setError(t("Fallo de red al guardar la entrada."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      id="journal-form"
      onSubmit={(event) => void submit(event)}
      className="card-shadow-sm rounded-xl border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {editing ? t("editar entrada") : t("nueva entrada")}
          </p>
          <h2 className="mt-2 font-display text-[26px] leading-tight text-ink">
            {editing ? t("Corrige lo que aprendiste") : t("Escribe la operación, no solo el resultado")}
          </h2>
        </div>
        {editing && (
          <button
            type="button"
            onClick={() => router.push("/diario")}
            className="rounded-full border border-line px-4 py-1.5 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            {t("Cancelar")}
          </button>
        )}
      </div>

      {source.deploymentId && (
        <p className="mt-3 rounded-lg border border-accent/20 bg-accent/[0.04] px-3 py-2 text-[10.5px] leading-relaxed text-muted">
          {t("Vinculada al despliegue")} {source.deploymentId.slice(0, 8)}…{" "}
          {source.orderId ? `${t("y la orden")} ${source.orderId.slice(0, 8)}…` : ""}
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("símbolo")}
          </span>
          <input
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            maxLength={24}
            placeholder="EURUSD"
            className="field font-mono uppercase"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("dirección")}
          </span>
          <select
            value={side}
            onChange={(event) => setSide(event.target.value)}
            className="field"
          >
            <option value="">{t("sin definir")}</option>
            <option value="long">{t("largo")}</option>
            <option value="short">{t("corto")}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("resultado")} (PnL)
          </span>
          <input
            value={pnl}
            onChange={(event) => setPnl(event.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            className="field font-mono"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("resultado")} %
          </span>
          <input
            value={pnlPct}
            onChange={(event) => setPnlPct(event.target.value)}
            inputMode="decimal"
            placeholder="0.0"
            className="field font-mono"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("apertura")}
          </span>
          <input
            type="datetime-local"
            value={openedAt}
            onChange={(event) => setOpenedAt(event.target.value)}
            className="field font-mono text-[11px]"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("cierre")}
          </span>
          <input
            type="datetime-local"
            value={closedAt}
            onChange={(event) => setClosedAt(event.target.value)}
            className="field font-mono text-[11px]"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("setup")}
          </span>
          <input
            value={setup}
            onChange={(event) => setSetup(event.target.value)}
            maxLength={80}
            placeholder={t("ruptura de Londres")}
            className="field"
          />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("etiquetas")} <span className="text-muted/40">({t("separadas por comas")})</span>
          </span>
          <input
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            maxLength={200}
            placeholder="ruptura, londres, disciplina"
            className="field"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("valoración")}
          </span>
          <select
            value={rating}
            onChange={(event) => setRating(Number(event.target.value))}
            className="field"
          >
            <option value={0}>{t("sin valorar")}</option>
            <option value={1}>1 · {t("mala")}</option>
            <option value={2}>2</option>
            <option value={3}>3 · {t("correcta")}</option>
            <option value={4}>4</option>
            <option value={5}>5 · {t("ejemplar")}</option>
          </select>
        </label>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("notas de la operación")}
          </span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={4000}
            rows={5}
            placeholder={t("Qué viste, qué hiciste y qué pasó.")}
            className="field leading-relaxed"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("lección")}
          </span>
          <textarea
            value={lesson}
            onChange={(event) => setLesson(event.target.value)}
            maxLength={2000}
            rows={5}
            placeholder={t("Qué harías distinto la próxima vez.")}
            className="field leading-relaxed"
          />
        </label>
      </div>

      <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
          {t("captura")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => void pickFile(event.target.files?.[0] ?? null)}
            className="text-[11px] text-muted"
          />
          <span className="text-[10px] text-muted/60">
            {t("o pega una URL")}
          </span>
          <input
            value={screenshotUrl.startsWith("data:") ? "" : screenshotUrl}
            onChange={(event) => setScreenshotUrl(event.target.value)}
            placeholder="https://…"
            className="field min-w-[220px] flex-1 font-mono text-[10px]"
          />
        </div>
        <input
          value={screenshotAlt}
          onChange={(event) => setScreenshotAlt(event.target.value)}
          maxLength={200}
          placeholder={t("texto alternativo de la captura")}
          className="field mt-2 text-[11px]"
        />
        {screenshotUrl && (
          <div className="mt-3 flex items-start gap-3">
            {/* La captura puede ser una URL externa o un data URL local. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={screenshotUrl}
              alt={screenshotAlt || t("Captura de la operación")}
              className="max-h-40 max-w-full rounded-lg border border-line object-contain"
            />
            <button
              type="button"
              onClick={() => {
                setScreenshotUrl("");
                setScreenshotAlt("");
                if (fileRef.current) fileRef.current.value = "";
              }}
              className="text-[10px] text-muted transition hover:text-down"
            >
              {t("Quitar")}
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy
            ? t("Guardando…")
            : editing
              ? t("Guardar cambios")
              : t("Añadir al diario")}
        </button>
        <span className="text-[10px] text-muted/70">
          {t("Se guarda solo en tu cuenta.")}
        </span>
      </div>

      {okMessage && (
        <p className="mt-3 text-[11.5px] leading-relaxed text-up">{okMessage}</p>
      )}
      {error && (
        <p className="mt-3 text-[11.5px] leading-relaxed text-down">{error}</p>
      )}
    </form>
  );
}
