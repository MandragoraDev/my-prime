import type { Metadata } from "next";
import { GymTabs } from "@/components/gym/gym-tabs";
import { RoutineList } from "@/components/gym/routine-list";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Gym" };

export default function GymPage() {
  return (
    <>
      <PageHeader eyebrow="Entrenamiento" title="Gym" />
      <GymTabs active="rutinas" />
      <RoutineList />
    </>
  );
}
