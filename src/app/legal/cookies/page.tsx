import type { Metadata } from "next";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal/cookies",
    title: "Política de cookies",
    description:
      "Oryon usa solo cookies esenciales de sesión e idioma. No hay publicidad ni analítica de terceros.",
    eyebrow: "cookies",
  });
}

const COOKIES = [
  {
    name: "oryon_session",
    purpose: "Mantener la sesión iniciada y proteger la cuenta.",
    duration: "30 días",
    type: "Esencial",
  },
  {
    name: "oryon_locale",
    purpose: "Recordar el idioma elegido.",
    duration: "1 año",
    type: "Esencial",
  },
  {
    name: "__stripe_mid / __stripe_sid",
    purpose:
      "Prevención de fraude y funcionamiento del pago en el dominio de Stripe.",
    duration: "Según Stripe",
    type: "Tercero esencial",
  },
];

export default function CookiesPage() {
  return (
    <LegalShell
      title="Política de cookies"
      eyebrow="cookies"
      intro="Oryon no usa cookies publicitarias ni analítica de terceros. Solo las necesarias para mantener la sesión, el idioma y el pago."
    >
      <LegalSection title="1. Qué usamos">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[11.5px]">
            <thead className="border-b border-line font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              <tr>
                <th className="py-2 pr-3 font-normal">Cookie</th>
                <th className="py-2 pr-3 font-normal">Para qué</th>
                <th className="py-2 pr-3 font-normal">Duración</th>
                <th className="py-2 font-normal">Tipo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {COOKIES.map((cookie) => (
                <tr key={cookie.name}>
                  <td className="py-2 pr-3 font-mono text-[10px] text-ink/85">
                    {cookie.name}
                  </td>
                  <td className="py-2 pr-3 text-muted">{cookie.purpose}</td>
                  <td className="py-2 pr-3 text-muted">{cookie.duration}</td>
                  <td className="py-2 text-muted">{cookie.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title="2. Almacenamiento local">
        <p>
          La app puede guardar en tu navegador el idioma, el borrador del
          laboratorio y la última posición del dashboard para el modo sin
          conexión. Ese almacenamiento no se envía a terceros y puedes borrarlo
          desde los ajustes del navegador.
        </p>
      </LegalSection>

      <LegalSection title="3. Consentimiento">
        <p>
          Las cookies esenciales no requieren consentimiento previo porque son
          necesarias para prestar el servicio que solicitas. Si en el futuro
          añadimos analítica o publicidad, pediremos consentimiento antes de
          activarlas y actualizaremos esta página.
        </p>
      </LegalSection>

      <LegalSection title="4. Cómo desactivarlas">
        <p>
          Puedes bloquear o borrar cookies desde la configuración de tu
          navegador. Si bloqueas `oryon_session`, no podrás iniciar sesión. El
          pago se realiza en el dominio de Stripe, que tiene su propia política
          de cookies.
        </p>
      </LegalSection>

      <LegalSection title="5. Más información">
        <p>
          Para el tratamiento de datos personales, consulta la{" "}
          <a href="/legal/privacidad" className="text-accent hover:underline">
            política de privacidad
          </a>
          .
        </p>
      </LegalSection>
    </LegalShell>
  );
}
