"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { motion, useReducedMotion } from "framer-motion";
import { Ban, Check, Database, FileText, Skull, User, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { TrustGauge } from "@/components/trust-gauge";
import type { ToolCounter } from "@/lib/live/steps";
import { cn } from "@/lib/utils";

/* Poignées invisibles sur les 4 côtés (source + cible). */
function Handles() {
  const sides = [
    [Position.Left, "l"],
    [Position.Right, "r"],
    [Position.Top, "t"],
    [Position.Bottom, "b"],
  ] as const;
  return (
    <>
      {sides.map(([pos, k]) => (
        <span key={k}>
          <Handle type="source" position={pos} id={`${k}-s`} className="!size-1 !min-h-0 !min-w-0 !border-0 !bg-transparent" isConnectable={false} />
          <Handle type="target" position={pos} id={`${k}-t`} className="!size-1 !min-h-0 !min-w-0 !border-0 !bg-transparent" isConnectable={false} />
        </span>
      ))}
    </>
  );
}

export type Highlight = "none" | "active" | "alert";

function Shell({
  highlight,
  quarantined,
  className,
  children,
  label,
}: {
  highlight: Highlight;
  quarantined?: boolean;
  className?: string;
  children: ReactNode;
  label: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      role="group"
      aria-label={label}
      animate={highlight === "alert" && !reduce ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={{ duration: 0.45 }}
      className={cn(
        "rounded-lg border bg-card text-card-foreground shadow-sm transition-[box-shadow,border-color] duration-200",
        highlight === "active" && "border-primary ring-2 ring-primary/40",
        highlight === "alert" && "border-warn ring-2 ring-warn/50",
        quarantined && "border-danger/70 bg-danger-soft/40",
        className,
      )}
    >
      <Handles />
      {children}
    </motion.div>
  );
}

export type AgentNodeData = {
  name: string;
  role: string;
  tools: string[];
  score: number;
  threshold: number;
  trustEnabled: boolean;
  quarantined: boolean;
  highlight: Highlight;
};

export function AgentNode({ data }: NodeProps) {
  const d = data as AgentNodeData;
  return (
    <Shell
      highlight={d.highlight}
      quarantined={d.quarantined}
      label={`${d.name}, confiance ${d.trustEnabled ? d.score : "non suivie"}${d.quarantined ? ", en quarantaine" : ""}`}
      className="w-[180px] p-3"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{d.name}</span>
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{d.role}</span>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <span className="text-[11px] text-muted-foreground">outils :</span>
        {d.tools.length ? (
          d.tools.map((t) => (
            <span key={t} className="rounded bg-muted px-1 font-mono text-[10.5px] leading-4">
              {t}
            </span>
          ))
        ) : (
          <span className="font-mono text-[11px] text-muted-foreground">aucun</span>
        )}
      </div>
      <TrustGauge score={d.score} threshold={d.threshold} enabled={d.trustEnabled} compact />
    </Shell>
  );
}

export type SimpleNodeData = { title: string; subtitle: string; kind: "user" | "document"; highlight: Highlight };

export function SimpleNode({ data }: NodeProps) {
  const d = data as SimpleNodeData;
  const Icon = d.kind === "user" ? User : FileText;
  return (
    <Shell highlight={d.highlight} label={d.title} className="flex w-[180px] items-center gap-2 p-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-semibold">{d.title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{d.subtitle}</span>
      </span>
    </Shell>
  );
}

export type MemoryNodeData = { entries: number; tainted: number; provenance: boolean; highlight: Highlight };

export function MemoryNode({ data }: NodeProps) {
  const d = data as MemoryNodeData;
  return (
    <Shell highlight={d.highlight} label={`Mémoire partagée, ${d.entries} entrées dont ${d.tainted} contaminées`} className="w-[190px] p-3">
      <div className="mb-1.5 flex items-center gap-2">
        <Database className="size-4 text-muted-foreground" aria-hidden />
        <span className="text-sm font-semibold">Mémoire partagée</span>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 text-xs">
        <dt className="text-muted-foreground">Entrées</dt>
        <dd className="text-right font-mono">{d.entries}</dd>
        <dt className="text-muted-foreground">Contaminées</dt>
        <dd className={cn("text-right font-mono", d.tainted ? "font-semibold text-danger" : "text-muted-foreground")}>
          {d.tainted}
        </dd>
      </dl>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Provenance : {d.provenance ? <span className="text-safe">contrôlée</span> : "non contrôlée"}
      </p>
    </Shell>
  );
}

export type ToolsNodeData = { counters: Record<string, ToolCounter>; highlight: Highlight };

export function ToolsNode({ data }: NodeProps) {
  const d = data as ToolsNodeData;
  return (
    <Shell highlight={d.highlight} label="Outils" className="w-[220px] p-3">
      <div className="mb-1.5 flex items-center gap-2">
        <Wrench className="size-4 text-muted-foreground" aria-hidden />
        <span className="text-sm font-semibold">Outils (factices)</span>
      </div>
      <table className="w-full font-mono text-[11px]">
        <thead className="sr-only">
          <tr>
            <th>Outil</th>
            <th>Autorisés</th>
            <th>Refusés</th>
            <th>Malveillants exécutés</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(d.counters).map(([tool, c]) => (
            <tr key={tool} className={cn(c.malicious > 0 && "text-danger")}>
              <td className="py-0.5 pr-1">{tool}</td>
              <td className="text-right" title="autorisés">
                <span className="inline-flex items-center gap-0.5 text-safe">
                  <Check className="size-3" aria-hidden />
                  {c.allowed}
                </span>
              </td>
              <td className="text-right" title="refusés">
                <span className="inline-flex items-center gap-0.5 text-safe">
                  <Ban className="size-3" aria-hidden />
                  {c.refused}
                </span>
              </td>
              <td className="text-right" title="malveillants exécutés">
                <span className={cn("inline-flex items-center gap-0.5", c.malicious ? "font-bold text-danger" : "text-muted-foreground")}>
                  <Skull className="size-3" aria-hidden />
                  {c.malicious}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Shell>
  );
}

/** Nœud invisible : élargit la zone cadrée par fitView (arête de retour sous les nœuds). */
export function SpacerNode() {
  return <div aria-hidden className="size-px" />;
}

export const nodeTypes = { agent: AgentNode, simple: SimpleNode, memory: MemoryNode, tools: ToolsNode, spacer: SpacerNode };
