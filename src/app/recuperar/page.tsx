import { AuthShell } from "@/components/AuthShell";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Recuperar contraseña") };
}

export default async function RecuperarPage() {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("recuperar acceso")}
      title={t("¿Olvidaste la contraseña?")}
      subtitle={t(
        "Escribe el correo de tu cuenta y te enviaremos un enlace de un solo uso para elegir otra.",
      )}
      footer={
        <>
          {t(
            "Si no llega en unos minutos, revisa el correo no deseado o pide otro enlace.",
          )}
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
