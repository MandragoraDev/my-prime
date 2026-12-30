import { Suspense, type ReactNode } from "react";
import { WelcomeGate } from "@/components/account/welcome-gate";
import { BottomNav, BottomNavFallback } from "@/components/layout/bottom-nav";

/** Shell de las 4 pestañas principales. El entreno activo (Fase 1) vive fuera de este grupo. */
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-2xl px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)]">
        {children}
      </main>
      {/* usePathname puede suspender en rutas dinámicas con Cache Components. */}
      <Suspense fallback={<BottomNavFallback />}>
        <BottomNav />
      </Suspense>
      <WelcomeGate />
    </>
  );
}
