import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-hud-accent text-hud-bg font-semibold hover:brightness-105 active:brightness-95",
  secondary: "bg-hud-raised text-hud-text border border-hud-border hover:border-hud-dim/60 hover:bg-hud-border/50",
  ghost: "text-hud-muted hover:text-hud-text hover:bg-hud-raised",
  danger: "bg-debuff/10 text-debuff border border-debuff/30 hover:bg-debuff/15",
  outline: "border border-hud-border text-hud-text hover:bg-hud-raised",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-lg",
  lg: "h-12 px-5 text-base gap-2 rounded-xl",
  icon: "size-10 rounded-lg",
  "icon-sm": "size-8 rounded-lg",
};

export function buttonStyles(variant: Variant = "secondary", size: Size = "md", className?: string): string {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center font-medium transition-[background-color,border-color,color,filter,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonStyles(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonStyles(variant, size, className)} {...props} />;
}
