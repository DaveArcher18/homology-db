import * as React from "react";
import { cn } from "../../lib/utils";

type BadgeTone = "default" | "muted" | "torsion" | "warn" | "ok";

const tones: Record<BadgeTone, string> = {
  default: "border-slate-300 bg-slate-50 text-slate-700",
  muted: "border-transparent bg-slate-100 text-slate-600",
  torsion: "border-amber-300 bg-amber-50 text-amber-800",
  warn: "border-rose-300 bg-rose-50 text-rose-800",
  ok: "border-emerald-300 bg-emerald-50 text-emerald-800",
};

export function Badge({
  className,
  tone = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
