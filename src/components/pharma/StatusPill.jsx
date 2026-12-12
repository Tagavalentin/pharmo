import React from "react";
import { cn } from "@/lib/utils";

const TONES = {
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-600/15",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  rose: "bg-rose-50 text-rose-700 ring-rose-600/15",
  slate: "bg-stone-100 text-stone-600 ring-stone-500/15",
  sky: "bg-sky-50 text-sky-800 ring-sky-600/15",
};

export default function StatusPill({ tone = "slate", children, className, dot = true }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ring-1 ring-inset",
        TONES[tone] || TONES.slate,
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}