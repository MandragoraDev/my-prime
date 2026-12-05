import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsScreen } from "@/components/settings/settings-screen";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader eyebrow="Personaje" title="Ajustes" />
      <SettingsScreen />
    </>
  );
}
