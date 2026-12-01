"use client";

import { useT } from "@/components/I18nProvider";
import {
  isStrongPassword,
  needsWeakAcceptance,
  passwordIssues,
} from "@/lib/auth/password-policy";

/**
 * Requisitos de la contraseña en vivo.
 *
 * Si falta mayúscula, minúscula o número se avisa y se pide una casilla de
 * responsabilidad: el usuario puede continuar con una contraseña débil, pero
 * no por accidente. La longitud mínima no se puede saltar.
 */
export function PasswordStrength({
  value,
  accepted,
  onAcceptedChange,
}: {
  value: string;
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
}) {
  const t = useT();
  const issues = passwordIssues(value);
  const strong = isStrongPassword(value);
  const weak = needsWeakAcceptance(value);

  const labels: Record<string, string> = {
    length: t("Al menos 8 caracteres"),
    upper: t("Una mayúscula"),
    lower: t("Una minúscula"),
    digit: t("Un número"),
  };

  return (
    <div className="mt-1">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px] leading-relaxed">
        {issues.map((issue) => (
          <li
            key={issue.key}
            className={`flex items-center gap-1.5 ${
              issue.ok ? "text-up" : "text-muted/70"
            }`}
          >
            <span aria-hidden="true" className="font-mono">
              {issue.ok ? "✓" : "·"}
            </span>
            {labels[issue.key]}
          </li>
        ))}
      </ul>

      {strong && (
        <p className="mt-1.5 text-[10.5px] text-up">{t("Contraseña fuerte")}</p>
      )}

      {weak && (
        <div className="mt-2 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2">
          <p className="text-[11px] font-medium text-accent-2">
            {t("Contraseña débil")}
          </p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
            {t(
              "Le falta algún requisito. Si la usas igualmente, será más fácil de adivinar y la seguridad de tu cuenta pasa a depender de ti.",
            )}
          </p>
          <label className="mt-2 flex items-start gap-2 text-[10.5px] leading-relaxed text-ink/80">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => onAcceptedChange(event.target.checked)}
              className="mt-0.5"
            />
            {t(
              "Acepto el riesgo y entiendo que Oryon no se hace cargo de las consecuencias de usar una contraseña débil.",
            )}
          </label>
        </div>
      )}
    </div>
  );
}
