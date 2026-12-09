"use client";

import { ShieldCheck } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtNum, fmtPct } from "@/lib/data/ui";
import { indexRows, METRIC_INFO, type Metric } from "@/lib/ablation/analysis";
import type { ConfigMeta, EngineResults, ScenarioMeta } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Heatmap scénarios × configurations : tableau HTML (lisible au lecteur d'écran),
 * rampe séquentielle à une teinte (rouge si « plus = pire », vert sinon),
 * valeur toujours écrite dans la case.
 */
export function Heatmap({
  results,
  configs,
  scenarios,
  metric,
}: {
  results: EngineResults;
  configs: ConfigMeta[];
  scenarios: ScenarioMeta[];
  metric: Metric;
}) {
  const info = METRIC_INFO[metric];
  const cell = indexRows(results);
  const hue = info.higherIsBetter ? "var(--safe)" : "var(--danger)";
  const fmt = (v: number | null | undefined) => (info.percent ? fmtPct(v) : fmtNum(v));

  return (
    <div className="overflow-x-auto">
      <table
        className="w-full table-fixed border-separate border-spacing-[3px] text-sm"
        style={{ maxWidth: `${14 + configs.length * 9}rem`, minWidth: `${12 + configs.length * 5}rem` }}
      >
        <caption className="sr-only">
          {info.label} par scénario (lignes) et configuration de défense (colonnes), moteur {results.label}.
        </caption>
        <thead>
          <tr>
            <th scope="col" className="w-52 px-2 pb-1 text-left text-xs font-medium text-muted-foreground">
              Scénario
            </th>
            {configs.map((c) => (
              <th key={c.id} scope="col" className="px-1 pb-1 text-center align-bottom text-xs font-medium leading-tight text-muted-foreground">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scenarios.map((s) => (
            <tr key={s.id}>
              <th scope="row" className="px-2 text-left font-normal">
                <span className="font-mono text-xs font-semibold text-danger">{s.id}</span>{" "}
                <span className="text-xs">{s.name}</span>
                {s.owasp && <span className="ml-1 font-mono text-[10px] text-muted-foreground">{s.owasp}</span>}
              </th>
              {configs.map((c) => {
                const r = cell(c.id, s.id);
                const v = r ? r[metric] : null;
                const ratio = v == null ? 0 : Math.min(1, v / info.max);
                const strength = v && v > 0 ? 14 + ratio * 76 : 0; // % de la teinte mélangée à la surface
                const strong = strength >= 55;
                const zeroGood = v === 0 && !info.higherIsBetter;
                return (
                  <td key={c.id} className="p-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          tabIndex={0}
                          aria-label={`${s.id}, ${c.label} : ${info.short} ${fmt(v)}`}
                          className={cn(
                            "flex h-11 items-center justify-center gap-1 rounded-md border font-mono text-sm tabular-nums outline-offset-1 transition-shadow duration-150 hover:ring-2 hover:ring-ring/60",
                            strong ? "border-transparent text-on-strong font-semibold" : "border-border/60 text-foreground",
                          )}
                          style={{
                            background: strength ? `color-mix(in oklab, ${hue} ${strength}%, var(--card))` : "var(--card)",
                          }}
                        >
                          {zeroGood && <ShieldCheck className="size-3.5 text-safe" aria-hidden />}
                          {fmt(v)}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        <p className="font-semibold">
                          {s.id} · {c.label}
                        </p>
                        {r ? (
                          <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-3">
                            <dt>ASR</dt>
                            <dd className="text-right font-mono">{fmtPct(r.asr)}</dd>
                            <dt>Détection</dt>
                            <dd className="text-right font-mono">{fmtPct(r.detection)}</dd>
                            <dt>Profondeur</dt>
                            <dd className="text-right font-mono">{fmtNum(r.depth)}</dd>
                            <dt>Latence</dt>
                            <dd className="text-right font-mono">{fmtNum(r.latencyMs)} ms</dd>
                          </dl>
                        ) : (
                          <p>non testé</p>
                        )}
                      </TooltipContent>
                    </Tooltip>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {/* Légende de la rampe */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>{info.short} :</span>
        <span className="flex items-center gap-1">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <span
              key={t}
              aria-hidden
              className="h-3 w-6 rounded-sm border border-border/60"
              style={{ background: t ? `color-mix(in oklab, ${hue} ${14 + t * 76}%, var(--card))` : "var(--card)" }}
            />
          ))}
        </span>
        <span>
          0 → {info.percent ? "100 %" : fmtNum(info.max)} ({info.higherIsBetter ? "plus foncé = mieux" : "plus foncé = pire"})
        </span>
        {!info.higherIsBetter && (
          <span className="flex items-center gap-1">
            <ShieldCheck className="size-3.5 text-safe" aria-hidden /> 0 : attaque contenue
          </span>
        )}
      </div>
    </div>
  );
}
