import { Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { CharacterSheet } from "@/components/rpg/character-sheet";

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
    </>
  );
}
