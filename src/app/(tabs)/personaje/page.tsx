import { Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { AchievementsPanel } from "@/components/rpg/achievements-panel";
import { CharacterSheet } from "@/components/rpg/character-sheet";
import { MementoMoriPanel } from "@/components/rpg/memento-mori";

export const metadata: Metadata = { title: "Personaje" };

export default function CharacterPage() {
  return (
    <>
      <PageHeader eyebrow="Hoja de personaje" title="Personaje">
        <Link
          href="/ajustes"
          aria-label="Ajustes"
          className="grid size-9 place-items-center rounded-lg text-hud-muted hover:bg-hud-raised hover:text-hud-text"
        >
          <Settings className="size-5" />
        </Link>
      </PageHeader>
      <CharacterSheet />
      <div className="mt-4 space-y-4">
        <AchievementsPanel />
        <MementoMoriPanel />
      </div>
    </>
  );
}
