"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { useT } from "@/components/I18nProvider";
import { PasswordInput } from "@/components/PasswordInput";
import { PasswordStrength } from "@/components/PasswordStrength";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { needsWeakAcceptance } from "@/lib/auth/password-policy";
import { safeNextPath } from "@/lib/auth/next-path";

const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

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
    passwordHint:
      "Recomendado: 8 caracteres, una mayúscula, una minúscula y un número.",
  },
};

export function AuthForm({
  mode,
  initialEmail = "",
}: {
  mode: Mode;
  initialEmail?: string;
}) {
  const router = useRouter();
  const copy = COPY[mode];
  const t = useT();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [weakAccepted, setWeakAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Segundo paso: reto temporal emitido tras validar correo y contraseña.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");

  // Captcha opcional: solo se exige si hay clave de sitio configurada.
  const [turnstileToken, setTurnstileToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const onTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (mode === "register" && password !== confirm) {
      setError(t("Las contraseñas no coinciden."));
      return;
    }

    if (mode === "register" && password.length === 0) {
      setError(t("Escribe una contraseña."));
      return;
    }

    if (
      mode === "register" &&
      needsWeakAcceptance(password) &&
      !weakAccepted
    ) {
      setError(
        t(
          "Marca la casilla para usar una contraseña débil o elige una más fuerte.",
        ),
      );
      return;
    }

    if (mode === "register" && TURNSTILE_SITE_KEY && !turnstileToken) {
      setError(t("Confirma que no eres un robot."));
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register"
            ? {
                name,
                email,
                password,
                acceptWeakPassword: weakAccepted && needsWeakAcceptance(password),
                turnstileToken,
              }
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
        if (TURNSTILE_SITE_KEY) {
          setTurnstileToken("");
          setCaptchaKey((value) => value + 1);
        }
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
        <PasswordInput
          name="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={setPassword}
          className="w-full rounded-lg border border-line bg-paper/60 py-2.5 pl-3 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      {mode === "register" && (
        <PasswordStrength
          value={password}
          accepted={weakAccepted}
          onAcceptedChange={setWeakAccepted}
        />
      )}

      {mode === "register" && (
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            {t("repetir contraseña")}
          </span>
          <PasswordInput
            name="confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={setConfirm}
            className="w-full rounded-lg border border-line bg-paper/60 py-2.5 pl-3 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
          />
        </label>
      )}

      {mode === "register" && TURNSTILE_SITE_KEY && (
        <TurnstileWidget
          key={captchaKey}
          siteKey={TURNSTILE_SITE_KEY}
          onToken={onTurnstileToken}
        />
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
        disabled={
          busy ||
          (mode === "register" &&
            needsWeakAcceptance(password) &&
            !weakAccepted)
        }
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
