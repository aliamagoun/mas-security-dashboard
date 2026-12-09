"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";
import { fmtNum } from "@/lib/data/ui";
import { cn } from "@/lib/utils";

/** Seuils de couleur : >= 0,7 sain, >= seuil alerte, < seuil quarantaine. */
export function trustTone(score: number, threshold: number) {
  if (score < threshold) return "danger" as const;
  if (score < 0.7) return "warn" as const;
  return "safe" as const;
}

const FILL = { safe: "bg-safe", warn: "bg-warn", danger: "bg-danger" };
const TEXT = { safe: "text-safe", warn: "text-warn", danger: "text-danger" };
const WORD = { safe: "sain", warn: "surveillé", danger: "non fiable" };

export function TrustGauge({
  score,
  threshold,
  label,
  enabled = true,
  compact = false,
}: {
  score: number;
  threshold: number;
  label?: string;
  enabled?: boolean;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const tone = trustTone(score, threshold);
  const quarantined = enabled && score < threshold;
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        {label && <span className="truncate font-medium">{label}</span>}
        <span className={cn("font-mono tabular-nums", enabled ? TEXT[tone] : "text-muted-foreground")}>
          {enabled ? `${fmtNum(score)} · ${WORD[tone]}` : "non suivi"}
        </span>
      </div>
      <div
        role="meter"
        aria-label={`Confiance${label ? ` de ${label}` : ""}`}
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score}
        aria-valuetext={enabled ? `${fmtNum(score)}${quarantined ? ", en quarantaine" : ""}` : "couche confiance désactivée"}
        className={cn("relative overflow-hidden rounded-full bg-muted", compact ? "h-1.5" : "h-2")}
      >
        <motion.div
          className={cn("absolute inset-y-0 left-0 w-full origin-left rounded-full", enabled ? FILL[tone] : "bg-muted-foreground/40")}
          initial={false}
          animate={{ scaleX: enabled ? score : 1 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 20 }}
        />
        <span
          aria-hidden
          className="absolute inset-y-0 w-px bg-foreground/60"
          style={{ left: `${threshold * 100}%` }}
        />
      </div>
      {quarantined && (
        <span className="inline-flex items-center gap-1 rounded border border-danger/50 bg-danger-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-danger">
          <Lock className="size-3" aria-hidden />
          QUARANTAINE
        </span>
      )}
    </div>
  );
}
