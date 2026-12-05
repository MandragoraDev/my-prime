"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Volume2 } from "lucide-react";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { db } from "@/lib/db/dexie";
import { SOUND_KEY, playChime, soundEnabled, unlockAudio } from "@/lib/feedback";

/** Preferencias de este dispositivo (no se sincronizan). */
export function PreferencesPanel() {
  const value = useLiveQuery(async () => (await db.meta.get(SOUND_KEY))?.value ?? true);
  const enabled = soundEnabled(value);

  return (
    <Panel>
      <Eyebrow>Preferencias</Eyebrow>
      <h2 className="mb-3 font-semibold">Este dispositivo</h2>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <Switch
            checked={enabled}
            onChange={(checked) => void db.meta.put({ key: SOUND_KEY, value: checked })}
            label="Sonido al terminar el descanso"
            description="Un cuenco suave además de la vibración. En iPhone no suena con el modo silencio."
          />
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Probar el sonido"
          onClick={() => {
            unlockAudio();
            playChime();
          }}
        >
          <Volume2 />
        </Button>
      </div>
    </Panel>
  );
}
