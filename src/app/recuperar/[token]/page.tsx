import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata = {
  title: "Nueva contraseña",
};

export default function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <AuthShell
      eyebrow="nueva contraseña"
      title="Elige otra contraseña"
      subtitle="El enlace caduca en una hora y solo puede usarse una vez. Al guardar se cierran las demás sesiones."
      footer={<>Si el enlace ha caducado, pide uno nuevo desde «Recuperar».</>}
    >
      <Suspense
        fallback={
          <p className="text-[13px] leading-[1.8] text-muted">
            Preparando el formulario…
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
