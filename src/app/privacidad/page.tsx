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
            <span className="text-hud-text">Con cuenta:</span> además, una copia en la nube, para que no pierdas nada al
            cambiar de teléfono.
          </p>
        </Section>
        <Section title="Cómo se usan">
          <p>Solo para que Prime funcione. No hay anuncios ni se venden tus datos.</p>
          <p>Las demás personas que usan Prime no ven tu progreso, tu peso ni tu diario.</p>
          <p>
            Como en cualquier app sin cifrado de extremo a extremo, mejor no escribas contraseñas ni subas fotos muy
            personales.
          </p>
          <p>Si envías un comentario por WhatsApp, llega con tu número, como cualquier mensaje.</p>
        </Section>
        <Section title="Cómo borrarlo">
          <p>
            En Ajustes → Cuenta y sincronización → Borrar mi cuenta. Se borran tu acceso, tus datos y tus fotos, aunque
            alguna foto puede tardar un poco en desaparecer del todo.
          </p>
          <p>Sin cuenta, en Ajustes → Datos → Borrar datos locales.</p>
        </Section>
      </div>
    </AccountPage>
  );
}
