import type { Metadata } from "next";
import { Suspense } from "react";
import { RoutineEditor } from "@/components/gym/routine-editor";

export const metadata: Metadata = { title: "Editar rutina" };

/** `/gym/rutina?id=…`: el id se lee en el cliente, así la ruta es estática y funciona offline. */
export default function RoutinePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-hud-panel" />}>
      <RoutineEditor />
    </Suspense>
  );
}
