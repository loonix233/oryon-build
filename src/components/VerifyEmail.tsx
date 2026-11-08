"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/I18nProvider";

type State = "loading" | "ok" | "error";

export function VerifyEmail() {
  const t = useT();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [state, setState] = useState<State>(() =>
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState(() =>
    token ? "" : t("El enlace no trae ningún token."),
  );
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!token) return;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.ok) {
          setState("error");
          setMessage(data?.error ?? t("No se pudo verificar el correo."));
          return;
        }
        setState("ok");
      })
      .catch(() => {
        setState("error");
        setMessage(t("No hay conexión con el servidor."));
      });
  }, [token, t]);

  return (
    <div className="flex flex-col gap-5">
      {state === "loading" && (
        <p className="text-[13px] leading-[1.8] text-muted">
          {t("Comprobando el enlace…")}
        </p>
      )}

      {state === "ok" && (
        <>
          <p className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
            {t("Correo verificado. Tu cuenta ya está completa.")}
          </p>
          <Link
            href="/lab"
            className="rounded-full bg-accent px-5 py-2.5 text-center text-[13px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Ir al laboratorio")}
          </Link>
        </>
      )}

      {state === "error" && (
        <>
          <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-down">
            {message}
          </p>
          <p className="text-[11.5px] leading-relaxed text-muted">
            {t("Entra en tu cuenta y pide un enlace nuevo desde")}{" "}
            <Link href="/cuenta" className="text-accent hover:underline">
              {t("Cuenta")}
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
