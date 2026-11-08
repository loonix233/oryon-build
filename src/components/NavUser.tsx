import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { getSessionUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

/** En la app de escritorio no hay pantalla de acceso: «Salir» no aporta nada. */
const DESKTOP_AUTOLOGIN = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

/**
 * Parte de la cabecera que depende de la sesión. Se renderiza dentro de un
 * <Suspense> para que el resto de la página no espere a la cookie.
 */
export async function NavUser() {
  const user = await getSessionUser();
  const t = await getT();

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
      >
        {t("Entrar")}
      </Link>
    );
  }

  const label = user.name ?? user.email;

  return (
    <span className="flex items-center gap-3">
      <Link
        href="/cuenta"
        title={user.email}
        className="hidden max-w-[150px] truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted transition hover:text-ink sm:block"
      >
        {label}
      </Link>
      <Link
        href="/cuenta"
        className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition hover:text-ink sm:hidden"
      >
        {t("Cuenta")}
      </Link>
      {DESKTOP_AUTOLOGIN ? null : <LogoutButton />}
    </span>
  );
}
