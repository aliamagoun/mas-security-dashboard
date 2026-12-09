import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "safe" | "warn" | "danger" | "info" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  safe: "border-safe/40 bg-safe-soft text-safe",
  warn: "border-warn/40 bg-warn-soft text-warn",
  danger: "border-danger/40 bg-danger-soft text-danger",
  info: "border-info/40 bg-info-soft text-info",
  neutral: "border-border bg-muted text-muted-foreground",
};

const TONE_ICON: Record<Tone, LucideIcon> = {
  safe: ShieldCheck,
  warn: AlertTriangle,
  danger: ShieldAlert,
  info: Info,
  neutral: CheckCircle2,
};

/** Badge sémantique : toujours une icône + un texte (jamais la couleur seule). */
export function StatusBadge({
  tone,
  children,
  icon,
  className,
  title,
}: {
  tone: Tone;
  children: ReactNode;
  icon?: LucideIcon | null;
  className?: string;
  title?: string;
}) {
  const Icon = icon === null ? null : (icon ?? TONE_ICON[tone]);
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-medium",
        TONE_CLASS[tone],
        className,
      )}
    >
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
      {children}
    </span>
  );
}
