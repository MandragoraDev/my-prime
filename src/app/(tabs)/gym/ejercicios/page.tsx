import type { Metadata } from "next";
import { ExerciseCatalog } from "@/components/gym/exercise-catalog";
import { GymTabs } from "@/components/gym/gym-tabs";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Ejercicios" };

export default function ExercisesPage() {
  return (
    <>
      <PageHeader eyebrow="Entrenamiento" title="Gym" />
      <GymTabs active="ejercicios" />
      <ExerciseCatalog />
    </>
  );
}
