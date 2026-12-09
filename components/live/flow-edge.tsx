"use client";

import { EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import { useLayoutEffect, useRef, useState } from "react";
import { LAYER_LABEL } from "@/lib/data/ui";
import { cn } from "@/lib/utils";
import { usePlayback } from "./playback-context";

export type FlowEdgeData = { route?: "curve" | "under" | "straight"; dashed?: boolean; label?: string; /** ordonnée du tracé "under" */ y?: number };

/** Arête : trait + historique (contaminé / bloqué) + particule animée de l'étape courante. */
export function FlowEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps) {
  const d = (data ?? {}) as FlowEdgeData;
  const { step, progress, edges } = usePlayback();
  const pathRef = useRef<SVGPathElement>(null);
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);

  let path: string;
  let mid: { x: number; y: number };
  if (d.route === "under") {
    const y = d.y ?? Math.max(sourceY, targetY) + 300;
    path = `M ${sourceX},${sourceY} L ${sourceX},${y - 12} Q ${sourceX},${y} ${sourceX - 12},${y} L ${targetX + 12},${y} Q ${targetX},${y} ${targetX},${y - 12} L ${targetX},${targetY}`;
    mid = { x: (sourceX + targetX) / 2, y };
  } else if (d.route === "straight") {
    path = `M ${sourceX},${sourceY} L ${targetX},${targetY}`;
    mid = { x: (sourceX + targetX) / 2, y: (sourceY + targetY) / 2 };
  } else {
    const dx = Math.abs(targetX - sourceX) * 0.4;
    const vertical = Math.abs(targetY - sourceY) > Math.abs(targetX - sourceX);
    const c1 = vertical ? `${sourceX},${(sourceY + targetY) / 2}` : `${sourceX + dx},${sourceY}`;
    const c2 = vertical ? `${targetX},${(sourceY + targetY) / 2}` : `${targetX - dx},${targetY}`;
    path = `M ${sourceX},${sourceY} C ${c1} ${c2} ${targetX},${targetY}`;
    mid = { x: (sourceX + targetX) / 2, y: (sourceY + targetY) / 2 };
  }

  const active = step?.edge === id;
  const blocked = active && !!step?.blockedBy;
  // Un message bloqué s'arrête à mi-chemin, devant le point de contrôle.
  const t = active ? (blocked ? Math.min(progress, 0.5) / 1 : progress) : 0;

  useLayoutEffect(() => {
    const el = pathRef.current;
    if (!active || !el) return setPt(null);
    const len = el.getTotalLength();
    const p = el.getPointAtLength(len * Math.min(1, t));
    setPt({ x: p.x, y: p.y });
  }, [active, t, path]);

  const hist = edges[id];
  const stroke = active
    ? "var(--primary)"
    : hist?.tainted
      ? "var(--danger)"
      : hist?.blocked
        ? "var(--safe)"
        : "var(--muted-foreground)";
  const tainted = step?.tone === "tainted";
  const arrived = blocked ? progress >= 0.5 : progress >= 1;

  return (
    <>
      <path
        ref={pathRef}
        id={id}
        d={path}
        fill="none"
        // Styles en ligne : la feuille de React Flow écraserait les attributs SVG.
        style={{
          stroke,
          strokeOpacity: active || hist?.used ? 0.95 : 0.4,
          strokeWidth: active ? 2.5 : hist?.tainted ? 2.25 : 1.5,
          strokeDasharray: d.dashed ? "5 5" : undefined,
          transition: "stroke 200ms ease, stroke-width 200ms ease",
        }}
        markerEnd="url(#flow-arrow)"
      />
      {pt && (
        <g transform={`translate(${pt.x},${pt.y})`} aria-hidden>
          {tainted && <circle r={13} fill="var(--danger)" opacity={0.18} />}
          <circle
            r={7}
            fill={tainted ? "var(--danger)" : "var(--safe)"}
            stroke="var(--background)"
            strokeWidth={2}
          />
          {tainted && <circle r={2.5} fill="var(--background)" />}
          {blocked && arrived && (
            <g stroke="var(--foreground)" strokeWidth={2.5} strokeLinecap="round">
              <line x1={-11} y1={-11} x2={11} y2={11} />
              <line x1={11} y1={-11} x2={-11} y2={11} />
            </g>
          )}
        </g>
      )}
      {(active && (blocked ? arrived : true)) || d.label ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute"
            style={{ transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y + (active ? (blocked ? 30 : 22) : 0)}px)` }}
          >
            {active ? (
              <span
                className={cn(
                  "inline-block whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-sm",
                  blocked
                    ? "border-safe/60 bg-safe-soft text-safe"
                    : tainted
                      ? "border-danger/60 bg-danger-soft text-danger"
                      : "border-safe/50 bg-safe-soft text-safe",
                )}
              >
                {blocked ? (
                  <span className="flex flex-col items-center leading-tight">
                    <span>BLOQUÉ</span>
                    <span>{LAYER_LABEL[step!.blockedBy!]}</span>
                  </span>
                ) : tainted ? (
                  "CONTAMINÉ"
                ) : (
                  "sain"
                )}
              </span>
            ) : (
              <span className="whitespace-nowrap rounded bg-background/80 px-1 text-[10px] text-muted-foreground">
                {d.label}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
