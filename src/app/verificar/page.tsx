import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { VerifyEmail } from "@/components/VerifyEmail";

export const metadata = {
  title: "Verificar correo",
};

export default function VerificarPage() {
  return (
    <AuthShell
      eyebrow="verificación"
      title="Confirmar tu correo"
      subtitle="Estamos comprobando el enlace de verificación de tu cuenta."
      footer={<>El enlace caduca en 24 horas y solo puede usarse una vez.</>}
    >
      <Suspense
        fallback={
          <p className="text-[13px] leading-[1.8] text-muted">
            Comprobando el enlace…
          </p>
        }
      >
        <VerifyEmail />
      </Suspense>
    </AuthShell>
  );
}
