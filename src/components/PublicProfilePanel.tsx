"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

interface Profile {
  id: string;
  name: string | null;
  bio: string;
  createdAt: string;
  strategies: number;
  published: number;
}

export function PublicProfilePanel() {
  const t = useT();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean; profile?: Profile; error?: string }
          | null;
        if (!active) return;
        if (!response.ok || !payload?.ok || !payload.profile) {
          setFeedback({
            kind: "error",
            text: payload?.error ?? t("No se pudo cargar el perfil."),
          });
          return;
        }
        setProfile(payload.profile);
        setName(payload.profile.name ?? "");
        setBio(payload.profile.bio ?? "");
      } catch {
        if (active) {
          setFeedback({
            kind: "error",
            text: t("Fallo de red al cargar el perfil."),
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [t]);

  async function save() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, bio }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; profile?: { id: string; name: string | null; bio: string }; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.profile) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo guardar el perfil."),
        });
        return;
      }
      setProfile((current) =>
        current
          ? {
              ...current,
              name: payload.profile!.name,
              bio: payload.profile!.bio,
            }
          : current,
      );
      setFeedback({ kind: "ok", text: t("Perfil público guardado.") });
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al guardar el perfil."),
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
        <div className="h-4 w-40 animate-pulse rounded bg-surface-2" />
        <div className="mt-3 h-20 animate-pulse rounded bg-surface-2" />
      </section>
    );
  }

  return (
    <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("perfil público")}
          </h2>
          <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-muted">
            {t(
              "Así te verán en la biblioteca y en las estrategias públicas. Tu correo nunca se muestra.",
            )}
          </p>
        </div>
        {profile && (
          <a
            href={`/u/${profile.id}`}
            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Ver mi perfil público")}
          </a>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("nombre visible")}
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder={t("Tu nombre o seudónimo")}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </label>
        <div className="flex flex-col justify-end gap-1 font-mono text-[10px] text-muted/70">
          <span>
            {profile?.strategies ?? 0} {t("estrategias guardadas")}
          </span>
          <span>
            {profile?.published ?? 0} {t("publicadas en la biblioteca")}
          </span>
        </div>
      </div>

      <label className="mt-3 flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
          {t("bio")}
        </span>
        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder={t(
            "Cuéntanos qué tipo de estrategias haces. Sin promesas de rentabilidad.",
          )}
          className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-accent/50"
        />
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy ? t("Guardando…") : t("Guardar perfil")}
        </button>
        {feedback && (
          <p
            className={`text-[11px] leading-relaxed ${
              feedback.kind === "ok" ? "text-up" : "text-down"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
}
