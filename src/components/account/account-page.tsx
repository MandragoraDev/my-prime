"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";

/** Página de cuenta fuera de las pestañas, con botón para volver. */
export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        className="mb-4 -ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-hud-muted hover:text-hud-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </button>
      <PageHeader eyebrow="Cuenta" title={title} />
      {children}
    </main>
  );
}
