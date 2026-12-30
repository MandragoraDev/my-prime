import { cn } from "@/lib/utils";

/** Firma de autoría; va en la bienvenida y al final de Ajustes. */
export function Signature({ className }: { className?: string }) {
  return (
    <p className={cn("text-center text-xs text-hud-dim", className)}>
      Desarrollado por{" "}
      <a
        href="https://mandragoradev.com"
        target="_blank"
        rel="noopener"
        className="inline-block py-1.5 font-display font-semibold tracking-wide text-hud-muted hover:text-hud-text"
      >
        MandragoraDev
      </a>
    </p>
  );
}
