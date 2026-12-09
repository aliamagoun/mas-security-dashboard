import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "./status-badge";

const TONE_TEXT: Record<Tone, string> = {
  safe: "text-safe",
  warn: "text-warn",
  danger: "text-danger",
  info: "text-info",
  neutral: "text-foreground",
};

export function StatTile({
  label,
  value,
  hint,
  tone = "neutral",
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-3.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className={cn("size-3.5", TONE_TEXT[tone])} aria-hidden />}
        {label}
      </span>
      <span className={cn("font-mono text-xl font-semibold tabular-nums", TONE_TEXT[tone])}>{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}
