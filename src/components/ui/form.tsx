"use client";

import { Eye, EyeOff, Minus, Plus } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const CONTROL =
  "w-full rounded-lg border border-hud-border bg-hud-bg px-3 text-sm text-hud-text placeholder:text-hud-dim transition-colors focus:border-hud-accent/70 focus:outline-none disabled:opacity-50";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-xs font-medium text-hud-muted">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-hud-dim">{hint}</p>}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CONTROL, "h-10", className)} {...props} />;
}

/** Contraseña con botón para verla mientras se escribe. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false} className={cn("pr-11", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-label="Mostrar la contraseña"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-hud-dim hover:text-hud-text"
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(CONTROL, "min-h-20 py-2", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(CONTROL, "h-10 appearance-none bg-hud-bg pr-8", className)} {...props} />;
}

/** Contador con botones − / +. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  format = (v) => String(v),
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  label: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="flex h-9 items-center rounded-lg border border-hud-border bg-hud-bg" role="group" aria-label={label}>
      <button
        type="button"
        className="grid h-full w-8 place-items-center text-hud-muted hover:text-hud-text disabled:opacity-30"
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        aria-label={`Reducir ${label}`}
      >
        <Minus className="size-3.5" />
      </button>
      <span className="min-w-9 flex-1 text-center text-sm tabular-nums" aria-live="polite">
        {format(value)}
      </span>
      <button
        type="button"
        className="grid h-full w-8 place-items-center text-hud-muted hover:text-hud-text disabled:opacity-30"
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        aria-label={`Aumentar ${label}`}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{label}</span>
        {description && <span className="block text-xs text-hud-dim">{description}</span>}
      </span>
      <span
        className={cn(
          "relative inline-flex h-6 w-10 shrink-0 rounded-full border transition-colors",
          checked ? "border-hud-accent/60 bg-hud-accent/30" : "border-hud-border bg-hud-bg",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4.5 rounded-full transition-all",
            checked ? "left-[1.1rem] bg-hud-accent" : "left-0.5 bg-hud-dim",
          )}
        />
      </span>
    </button>
  );
}

/** Control segmentado (radio group). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex rounded-lg border border-hud-border bg-hud-bg p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
            o.value === value ? "bg-hud-raised text-hud-text shadow-sm" : "text-hud-dim hover:text-hud-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Chip conmutador (filtros, selección múltiple). */
export function ToggleChip({
  active,
  onClick,
  children,
  color,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Color del punto identificativo (atributo, rareza…). */
  color?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
        active ? "border-hud-accent/60 bg-hud-accent/10 text-hud-text" : "border-hud-border text-hud-muted hover:text-hud-text",
        className,
      )}
    >
      {color && <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  );
}
