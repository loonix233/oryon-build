import { AuthShell } from "@/components/AuthShell";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata = {
  title: "Recuperar contraseña",
};

export default function RecuperarPage() {
  return (
    <AuthShell
      eyebrow="recuperar acceso"
      title="¿Olvidaste la contraseña?"
      subtitle="Escribe el correo de tu cuenta y te enviaremos un enlace de un solo uso para elegir otra."
      footer={
        <>
          Si no llega en unos minutos, revisa el correo no deseado o pide otro
          enlace.
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
