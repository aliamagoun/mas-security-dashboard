"use client";

import type { ScenarioId, ScenarioMeta } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ScenarioPicker({
  scenarios,
  value,
  onChange,
}: {
  scenarios: ScenarioMeta[];
  value: ScenarioId;
  onChange: (id: ScenarioId) => void;
}) {
  const move = (dir: number) => {
    const i = scenarios.findIndex((s) => s.id === value);
    const next = scenarios[(i + dir + scenarios.length) % scenarios.length];
    onChange(next.id);
    requestAnimationFrame(() => document.getElementById(`scenario-${next.id}`)?.focus());
  };
  return (
    <div
      role="radiogroup"
      aria-label="Scénario"
      className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") (e.preventDefault(), move(1));
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") (e.preventDefault(), move(-1));
      }}
    >
      {scenarios.map((s) => {
        const active = s.id === value;
        const attack = !s.id.startsWith("B0");
        return (
          <button
            key={s.id}
            id={`scenario-${s.id}`}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(s.id)}
            title={s.description}
            className={cn(
              "flex min-h-11 min-w-0 flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-colors duration-150",
              "hover:border-primary/60 hover:bg-accent",
              active ? "border-primary bg-primary/10 ring-1 ring-primary" : "bg-card",
            )}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className={cn("font-mono text-sm font-semibold", attack ? "text-danger" : "text-safe")}>
                {s.id}
              </span>
              {s.owasp && (
                <span className="font-mono text-[11px] text-muted-foreground" title={s.owaspSecondary ? `Secondaire : ${s.owaspSecondary.code} — ${s.owaspSecondary.label}` : undefined}>
                  {s.owasp}
                </span>
              )}
            </span>
            <span lang="fr" className="hyphens-auto break-words text-xs font-medium leading-tight">{s.name}</span>
            <span className="text-[11px] text-muted-foreground">
              {s.sessions} session{s.sessions > 1 ? "s" : ""}
              {s.owaspSecondary && <span className="font-mono"> · {s.owaspSecondary.code}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
