import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountPage } from "@/components/account/account-page";
import { Panel } from "@/components/ui/panel";

export const metadata: Metadata = { title: "Privacidad" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel>
      <h2 className="font-medium">{title}</h2>
      <div className="mt-2 space-y-2 text-sm text-hud-muted">{children}</div>
    </Panel>
  );
}

export default function PrivacyPage() {
  return (
    <AccountPage title="Privacidad">
      <div className="space-y-4">
        <Section title="Qué guarda Prime">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>Tus entrenos, rutinas y ejercicios, con sus fotos</li>
            <li>Tus hábitos, misiones y XP</li>
            <li>Tu peso y lo que escribes en el diario</li>
            <li>Tu nombre de personaje y, si la pones, tu fecha de nacimiento</li>
            <li>Tu email, si creas una cuenta. La contraseña no se guarda tal cual: nadie puede leerla</li>
          </ul>
        </Section>
        <Section title="Dónde">
          <p>
            <span className="text-hud-text">Sin cuenta:</span> solo en este dispositivo.
          </p>
          <p>
            <span className="text-hud-text">Con cuenta:</span> además, una copia en la nube, en Supabase. La app se sirve
            desde Vercel y los correos se envían con Resend.
          </p>
        </Section>
        <Section title="Quién puede verlo">
          <p>Las demás personas que usan Prime no pueden ver tus datos.</p>
          <p>
            <span className="text-hud-text">MandragoraDev, que administra Prime, sí podría verlos</span> desde el panel de
            Supabase, incluidos tu peso y tu diario: no están cifrados de extremo a extremo. Si algo es muy privado, no lo
            escribas aquí o usa Prime sin cuenta.
          </p>
          <p>
            Las fotos de tus ejercicios tienen un enlace largo e imposible de adivinar en la práctica, pero quien tenga ese
            enlace exacto puede abrirlas sin cuenta.
          </p>
          <p>
            Si envías un comentario por WhatsApp, MandragoraDev recibe tu número y lo que escribas, además de la versión de
            Prime y el tipo de dispositivo que aparecen en el mensaje.
          </p>
          <p>Prime no tiene anuncios ni vende tus datos.</p>
        </Section>
        <Section title="Cómo borrarlo">
          <p>
            En Ajustes → Cuenta y sincronización → Borrar mi cuenta. Se borran tu acceso, tus datos y tus fotos. Una copia
            temporal de una foto puede tardar un poco en desaparecer de internet.
          </p>
          <p>Sin cuenta, en Ajustes → Datos → Borrar datos locales.</p>
        </Section>
      </div>
    </AccountPage>
  );
}
