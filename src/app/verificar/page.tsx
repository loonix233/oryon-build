import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { VerifyEmail } from "@/components/VerifyEmail";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Verificar correo") };
}

export default async function VerificarPage() {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("verificación")}
      title={t("Confirmar tu correo")}
      subtitle={t("Estamos comprobando el enlace de verificación de tu cuenta.")}
      footer={
        <>
          {t("El enlace caduca en 24 horas y solo puede usarse una vez.")}
        </>
      }
    >
      <Suspense
        fallback={
          <p className="text-[13px] leading-[1.8] text-muted">
            {t("Comprobando el enlace…")}
          </p>
        }
      >
        <VerifyEmail />
      </Suspense>
    </AuthShell>
  );
}
