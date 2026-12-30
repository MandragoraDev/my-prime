"use client";

import { Dumbbell } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Miniatura del ejercicio, en tonos apagados para que no choque con el tema, con respaldo si la imagen falla (p. ej. sin conexión y sin caché). */
export function ExerciseThumb({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  return <Thumb key={src ?? "none"} src={src} alt={alt} className={className} />;
}

function Thumb({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={cn("grid place-items-center bg-hud-raised text-hud-dim", className)} role="img" aria-label={alt}>
        <Dumbbell className="size-1/3 min-h-4 min-w-4" aria-hidden />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("bg-white object-cover brightness-90 saturate-[.35] sepia-[.2]", className)}
    />
  );
}
