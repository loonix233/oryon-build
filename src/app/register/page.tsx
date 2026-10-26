import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const metadata = {
  title: "Crear cuenta",
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="nueva cuenta"
      title="Crear tu cuenta"
      subtitle="Un correo y una contraseña. Las estrategias y despliegues quedan ligados solo a esta cuenta."
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="text-accent transition hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <AuthForm mode="register" />
    </AuthShell>
  );
}
