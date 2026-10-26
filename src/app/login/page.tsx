import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const metadata = {
  title: "Entrar",
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="acceso"
      title="Entrar en Oryon"
      subtitle="Tu laboratorio, tus versiones y tus despliegues quedan detrás de la sesión."
      footer={
        <>
          ¿Todavía no tienes cuenta?{" "}
          <Link
            href="/register"
            className="text-accent transition hover:underline"
          >
            Crear una cuenta
          </Link>
        </>
      }
    >
      <AuthForm mode="login" />
    </AuthShell>
  );
}
