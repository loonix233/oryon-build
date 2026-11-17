"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useT } from "@/components/I18nProvider";
import { safeNextPath } from "@/lib/auth/next-path";

type Mode = "login" | "register";

const COPY: Record<
  Mode,
  { submit: string; busy: string; passwordHint: string | null }
> = {
  login: {
    submit: "Entrar",
    busy: "Entrando…",
    passwordHint: null,
  },
  register: {
    submit: "Crear cuenta",
    busy: "Creando cuenta…",
    passwordHint: "Mínimo 8 caracteres.",
  },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const copy = COPY[mode];
  const t = useT();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Segundo paso: reto temporal emitido tras validar correo y contraseña.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (mode === "register" && password !== confirm) {
      setError(t("Las contraseñas no coinciden."));
      return;
    }

    if (mode === "register" && password.length < 8) {
      setError(t("La contraseña necesita al menos 8 caracteres."));
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register"
            ? { name, email, password }
            : { email, password },
        ),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        twoFactorRequired?: boolean;
        challenge?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setError(
          payload?.error
            ? t(payload.error)
            : t("No se pudo completar la operación."),
        );
        return;
      }

      if (payload.twoFactorRequired && payload.challenge) {
        setChallenge(payload.challenge);
        setCode("");
        return;
      }

      const next = new URLSearchParams(window.location.search).get("next");

      router.replace(
        mode === "register"
          ? "/cuenta?verificar=1"
          : safeNextPath(next, "/lab"),
      );
      router.refresh();
    } catch {
      setError(t("No hay conexión con el servidor. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!challenge) return;

    if (!code.trim()) {
      setError(t("Escribe el código de tu aplicación."));
      return;
    }

    setBusy(true);

    try {
      const response = await fetch("/api/auth/two-factor/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge, code }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        expired?: boolean;
      } | null;

      if (!response.ok || !payload?.ok) {
        setError(
          payload?.error
            ? t(payload.error)
            : t("No se pudo comprobar el código."),
        );
        if (payload?.expired) {
          setChallenge(null);
          setCode("");
        }
        return;
      }

      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNextPath(next, "/lab"));
      router.refresh();
    } catch {
      setError(t("No hay conexión con el servidor. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  if (challenge) {
    return (
      <form onSubmit={verifyCode} className="flex flex-col gap-4" noValidate>
        <p className="text-[12.5px] leading-relaxed text-muted">
          {t(
            "Abre tu aplicación de autenticación y escribe el código de 6 dígitos.",
          )}
        </p>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("código de verificación")}
          </span>
          <input
            type="text"
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="123456"
            className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 font-mono text-[16px] tracking-[0.2em] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
          />
        </label>

        <p className="text-[10.5px] leading-relaxed text-muted/70">
          {t("También puedes usar uno de tus códigos de recuperación.")}
        </p>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-1 rounded-full bg-accent px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? t("Comprobando…") : t("Verificar código")}
        </button>

        <button
          type="button"
          onClick={() => {
            setChallenge(null);
            setCode("");
            setError(null);
          }}
          className="text-center text-[11.5px] text-muted transition hover:text-ink"
        >
          {t("Volver al acceso")}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {mode === "register" && (
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("nombre")}{" "}
            <span className="normal-case tracking-normal">{t("(opcional)")}</span>
          </span>
          <input
            type="text"
            name="name"
            autoComplete="name"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("Cómo quieres que te llamemos")}
            className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
          />
        </label>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("correo")}
        </span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("tu@correo.com")}
          className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("contraseña")}
          </span>
          {copy.passwordHint && (
            <span className="text-[10px] text-muted/70">{t(copy.passwordHint)}</span>
          )}
        </span>
        <input
          type="password"
          name="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "register" ? 8 : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
          className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      {mode === "register" && (
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("repetir contraseña")}
          </span>
          <input
            type="password"
            name="confirm"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
          />
        </label>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 rounded-full bg-accent px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? t(copy.busy) : t(copy.submit)}
      </button>

      {mode === "login" && (
        <Link
          href="/recuperar"
          className="text-center text-[11.5px] text-muted transition hover:text-ink"
        >
          {t("¿Olvidaste tu contraseña?")}
        </Link>
      )}

      <p className="mt-1 text-[10.5px] leading-relaxed text-muted/70">
        {t("Al continuar aceptas que Oryon guarde tu correo y tus estrategias en esta instalación. No se envían a terceros.")}
      </p>
    </form>
  );
}
