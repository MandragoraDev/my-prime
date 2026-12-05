import type { Metadata } from "next";
import { HabitManager } from "@/components/habits/habit-manager";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Hábitos" };

export default function HabitsPage() {
  return (
    <>
      <PageHeader eyebrow="Main Quests" title="Hábitos" />
      <HabitManager />
    </>
  );
}
