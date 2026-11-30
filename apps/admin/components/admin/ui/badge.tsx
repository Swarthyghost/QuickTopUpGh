import type { HTMLAttributes } from "react";
import { cn } from "./cn";

const TONES = {
  green: "bg-success/15 text-success",
  amber: "bg-warning/15 text-warning",
  red: "bg-danger/15 text-danger",
  grey: "bg-muted text-muted-foreground",
  blue: "bg-info/15 text-info",
  yellow: "bg-primary text-primary-foreground",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({ tone = "grey", className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)}
      {...props}
    />
  );
}
