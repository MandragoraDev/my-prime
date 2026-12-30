"use client";

import { ArrowLeft, Check, Dumbbell, ListChecks, PencilLine } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { HabitPresetPicker, toggleName } from "@/components/habits/habit-preset-picker";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Ornament } from "@/components/ui/ornament";
import { toast } from "@/components/ui/toast";
import { habitPresets } from "@/lib/habits/actions";
import { cn } from "@/lib/utils";
import { completeSetup, type SetupChoices } from "@/lib/welcome";

type Step = "character" | "gym" | "habits";

const COPY: Record<Step, { title: string; text: string }> = {
  character: { title: "Tu personaje", text: "Sube de nivel con lo que haces cada día. ¿Cómo se llama?" },
  gym: { title: "Tu gimnasio", text: "Las rutinas se turnan solas: al terminar una, Prime te propone la siguiente." },
  habits: { title: "Tus hábitos", text: "Dos o tres bastan para empezar. Cada uno sube un atributo de tu personaje." },
};

/** Primeros pasos al empezar de cero: nombre, gym (si lo usa) y hábitos. Todo se puede saltar y cambiar después. */
export function SetupGuide() {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [gym, setGym] = useState(true);
  const [exampleRoutines, setExampleRoutines] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const steps: Step[] = gym ? ["character", "gym", "habits"] : ["character", "habits"];
  const current = steps[step];
  const last = step === steps.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  const finish = async (choices: SetupChoices) => {
    setBusy(true);
    try {
      await completeSetup(choices);
    } catch (error) {
      console.error("[setup]", error);
      toast({ tone: "error", title: "No se pudo guardar. Inténtalo de nuevo." });
      setBusy(false);
    }
  };

  const presets = habitPresets(gym);
  const habits = presets.filter((p) => picked.includes(p.name));

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (!last) setStep(step + 1);
    else void finish({ username, gym, exampleRoutines, habits });
  };

  const skip = () => {
    if (current === "character") setUsername("");
    if (current === "gym") setExampleRoutines(false);
    if (!last) setStep(step + 1);
    else void finish({ username, gym, exampleRoutines, habits: [] });
  };

  const { title, text } = COPY[current];

  return (
    <form onSubmit={next} className="flex flex-1 flex-col">
      <div className="flex h-10 items-center justify-between">
        {step > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setStep(step - 1)}
            className="-ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-hud-muted hover:text-hud-text"
          >
            <ArrowLeft className="size-4" aria-hidden /> Volver
          </button>
        ) : (
          <span />
        )}
        <span className="font-mono text-xs text-hud-dim">
          <span className="sr-only">Paso </span>
          {step + 1}
          <span aria-hidden> / </span>
          <span className="sr-only"> de </span>
          {steps.length}
        </span>
      </div>

      <h1
        ref={heading}
        id="welcome-title"
        tabIndex={-1}
        className="mt-6 font-display text-2xl font-semibold tracking-wide outline-none"
      >
        {title}
      </h1>
      <Ornament className="mt-1 mb-4" />
      <p className="mb-6 text-hud-muted">{text}</p>

      {current === "character" && (
        <div className="space-y-6">
          <Field label="Nombre" hint="Solo lo ves tú. Puedes cambiarlo en Ajustes.">
            {(id) => (
              <Input
                id={id}
                className="h-12 text-base"
                value={username}
                maxLength={40}
                autoComplete="nickname"
                enterKeyHint="next"
                placeholder="Aventurero"
                onChange={(e) => setUsername(e.target.value)}
              />
            )}
          </Field>
          <div>
            <p id="setup-gym" className="mb-2 text-sm font-medium">
              ¿Vas al gym?
            </p>
            <div role="radiogroup" aria-labelledby="setup-gym" className="space-y-2.5">
              <Option
                icon={<Dumbbell />}
                title="Sí, quiero registrar mis entrenos"
                text="Rutinas, series y récords, además de tus hábitos."
                selected={gym}
                onSelect={() => setGym(true)}
              />
              <Option
                icon={<ListChecks />}
                title="No, solo hábitos"
                text="El gym no aparece. Puedes activarlo en Ajustes."
                selected={!gym}
                onSelect={() => setGym(false)}
              />
            </div>
          </div>
        </div>
      )}

      {current === "gym" && (
        <div role="radiogroup" aria-label="Rutinas" className="space-y-2.5">
          <Option
            icon={<Dumbbell />}
            title="Empezar con rutinas de ejemplo"
            text="Empuje, Tirón y Pierna, con sus ejercicios. Puedes editarlas."
            selected={exampleRoutines}
            onSelect={() => setExampleRoutines(true)}
          />
          <Option
            icon={<PencilLine />}
            title="Crear las mías después"
            text="Las haces desde la pestaña Gym cuando quieras."
            selected={!exampleRoutines}
            onSelect={() => setExampleRoutines(false)}
          />
        </div>
      )}

      {current === "habits" && (
        <HabitPresetPicker presets={presets} picked={picked} onToggle={(name) => setPicked(toggleName(name))} />
      )}

      <div className="mt-auto space-y-2 pt-8">
        <Button type="submit" size="lg" variant="primary" className="w-full" disabled={busy}>
          {!last ? "Siguiente" : busy ? "Preparando…" : "Empezar"}
        </Button>
        <Button variant="ghost" className="w-full" disabled={busy} onClick={skip}>
          Saltar este paso
        </Button>
      </div>
    </form>
  );
}

function Option({
  icon,
  title,
  text,
  selected,
  onSelect,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors",
        selected ? "border-hud-accent/60 bg-hud-accent/10" : "border-hud-border bg-hud-panel hover:border-hud-dim/60",
      )}
    >
      <span className="shrink-0 text-hud-accent [&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs text-hud-muted">{text}</span>
      </span>
      <Check className={cn("size-4 shrink-0 text-hud-accent", !selected && "invisible")} aria-hidden />
    </button>
  );
}
