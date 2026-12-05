import type { ReactNode } from "react";

/** Entreno activo: pantalla completa, sin barra de pestañas. */
export default function WorkoutLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-2xl px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]">{children}</main>;
}
