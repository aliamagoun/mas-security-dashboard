"use client";

import { Switch } from "@/components/ui/switch";
import { comboKey } from "@/lib/data/traces";
import type { ConfigMeta, LayerId, LayerMeta } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LayerSwitches({
  layers,
  configs,
  value,
  onChange,
}: {
  layers: LayerMeta[];
  configs: ConfigMeta[];
  value: LayerId[];
  onChange: (next: LayerId[]) => void;
}) {
  const on = new Set(value);
  const current = comboKey(value);
  const toggle = (id: LayerId, checked: boolean) => {
    const next = new Set(on);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(layers.map((l) => l.id).filter((l) => next.has(l)));
  };

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-md border bg-card">
        {layers.map((l, i) => (
          <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <label htmlFor={`layer-${l.id}`} className="min-w-0 flex-1 cursor-pointer">
              <span className="flex items-center gap-2 text-sm font-medium">
                <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                {l.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{l.checkpoint}</span>
            </label>
            <span className="flex items-center gap-2">
              <span className={cn("w-8 text-right font-mono text-xs", on.has(l.id) ? "text-safe" : "text-muted-foreground")}>
                {on.has(l.id) ? "ON" : "OFF"}
              </span>
              <Switch
                id={`layer-${l.id}`}
                checked={on.has(l.id)}
                onCheckedChange={(c) => toggle(l.id, c)}
                aria-describedby={`layer-${l.id}-desc`}
              />
              <span id={`layer-${l.id}-desc`} className="sr-only">
                {l.description}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Configurations de l&apos;étude d&apos;ablation
        </p>
        <div className="flex flex-wrap gap-1.5">
          {configs.map((c) => {
            const active = comboKey(c.layers) === current;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(c.layers)}
                className={cn(
                  "min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 hover:bg-accent",
                  active && "border-primary bg-primary/10 text-primary",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
