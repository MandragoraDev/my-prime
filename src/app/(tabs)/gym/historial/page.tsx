import type { Metadata } from "next";
import { GymTabs } from "@/components/gym/gym-tabs";
import { SessionHistory } from "@/components/gym/session-history";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Historial" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader eyebrow="Entrenamiento" title="Gym" />
      <GymTabs active="historial" />
      <SessionHistory />
    </>
  );
}
