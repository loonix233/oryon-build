import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Nueva contraseña") };
}

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("nueva contraseña")}
      title={t("Elige otra contraseña")}
      subtitle={t(
        "El enlace caduca en una hora y solo puede usarse una vez. Al guardar se cierran las demás sesiones.",
      )}
      footer={
        <>
          {t("Si el enlace ha caducado, pide uno nuevo desde «Recuperar».")}
        </>
      }
    >
      <Suspense
        fallback={
          <p className="text-[13px] leading-[1.8] text-muted">
            {t("Preparando el formulario…")}
          </p>
        }
      >
        <ResetForm params={params} />
      </Suspense>
    </AuthShell>
  );
}

async function ResetForm({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  return <ResetPasswordForm token={token} />;
}
