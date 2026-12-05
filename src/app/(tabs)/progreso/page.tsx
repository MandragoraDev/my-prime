import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressDashboard } from "@/components/progress/progress-dashboard";

export const metadata: Metadata = { title: "Progreso" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader eyebrow="Analíticas" title="Progreso" />
      <ProgressDashboard />
    </>
  );
}
