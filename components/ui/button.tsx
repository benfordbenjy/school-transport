import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const variants: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-paid text-white hover:bg-paid/90 focus-visible:ring-paid/40",
  secondary:
    "border border-line bg-card text-foreground hover:bg-background focus-visible:ring-foreground/20",
  ghost:
    "border border-transparent bg-transparent text-muted hover:bg-background hover:text-foreground focus-visible:ring-foreground/20",
  danger:
    "border border-transparent bg-overdue text-white hover:bg-overdue/90 focus-visible:ring-overdue/40",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-3 text-xs md:h-9",
  md: "h-12 px-4 text-sm md:h-10",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
