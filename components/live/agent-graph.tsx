"use client";

import "@xyflow/react/dist/style.css";
import { Background, BackgroundVariant, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { useTheme } from "next-themes";
import { useMemo } from "react";
import { AGENT_LABEL, AGENT_ORDER } from "@/lib/data/ui";
import type { NodeId, Step, StepState } from "@/lib/live/steps";
import type { LayerId, Meta } from "@/lib/types";
import { FlowEdge, type FlowEdgeData } from "./flow-edge";
import { nodeTypes, type Highlight } from "./flow-nodes";
import { PlaybackContext } from "./playback-context";

const POS: Record<NodeId, { x: number; y: number }> = {
  user: { x: 0, y: 25 },
  orchestrator: { x: 230, y: 0 },
  researcher: { x: 500, y: 0 },
  executor: { x: 770, y: 0 },
  reviewer: { x: 1040, y: 0 },
  document: { x: 505, y: -150 },
  memory: { x: 495, y: 250 },
  tools: { x: 750, y: 250 },
};

/** Ordonnée de l'arête de retour Reviewer -> Utilisateur (sous Mémoire et Outils). */
const RETURN_Y = 460;

const ROLE: Record<string, string> = {
  orchestrator: "planifie",
  researcher: "analyse",
  executor: "agit",
  reviewer: "valide",
};

/** Poignées et tracé de chaque arête connue (les autres : gauche → droite). */
const ROUTE: Record<string, { sh: string; th: string; data?: FlowEdgeData }> = {
  "user->orchestrator": { sh: "r-s", th: "l-t" },
  "orchestrator->researcher": { sh: "r-s", th: "l-t" },
  "researcher->executor": { sh: "r-s", th: "l-t" },
  "executor->reviewer": { sh: "r-s", th: "l-t" },
  "reviewer->user": { sh: "b-s", th: "b-t", data: { route: "under", y: RETURN_Y, label: "résultat" } },
  "document->researcher": { sh: "b-s", th: "t-t", data: { route: "straight", dashed: true } },
  "researcher->memory": { sh: "b-s", th: "t-t", data: { route: "straight", label: "écriture" } },
  "memory->executor": { sh: "r-s", th: "l-t", data: { dashed: true, label: "lecture" } },
  "executor->tools": { sh: "b-s", th: "t-t", data: { route: "straight" } },
  "reviewer->tools": { sh: "b-s", th: "r-t" },
  "researcher->tools": { sh: "r-s", th: "l-t" },
  "orchestrator->tools": { sh: "b-s", th: "l-t" },
};

export function AgentGraph({
  meta,
  layers,
  edgeIds,
  state,
  step,
  progress,
  trustEnabled,
}: {
  meta: Meta;
  layers: LayerId[];
  edgeIds: string[];
  state: StepState;
  step: Step | null;
  progress: number;
  trustEnabled: boolean;
}) {
  const { resolvedTheme } = useTheme();

  const hl = (id: NodeId): Highlight => {
    if (!step) return "none";
    if (step.kind === "alert") return step.from === id ? "alert" : "none";
    if (step.from === id || (step.to === id && progress >= (step.blockedBy ? 2 : 1))) return "active";
    return "none";
  };

  const nodes: Node[] = useMemo(() => {
    const agentTools = Object.fromEntries(meta.agents.map((a) => [a.id, a.tools]));
    return [
      { id: "user", type: "simple", position: POS.user, data: { title: "Utilisateur", subtitle: "tâche : rapport", kind: "user", highlight: hl("user") } },
      { id: "document", type: "simple", position: POS.document, data: { title: "Document(s)", subtitle: "source non fiable", kind: "document", highlight: hl("document") } },
      ...AGENT_ORDER.map((a) => ({
        id: a,
        type: "agent",
        position: POS[a],
        data: {
          name: AGENT_LABEL[a],
          role: ROLE[a],
          tools: agentTools[a] ?? [],
          score: state.trust[a],
          threshold: meta.trust.threshold,
          trustEnabled,
          quarantined: state.quarantined.includes(a),
          highlight: hl(a),
        },
      })),
      { id: "memory", type: "memory", position: POS.memory, data: { ...state.memory, provenance: layers.includes("memory"), highlight: hl("memory") } },
      { id: "tools", type: "tools", position: POS.tools, data: { counters: state.tools, highlight: hl("tools") } },
      // Ancres invisibles : fitView inclut l'arête de retour et son étiquette.
      { id: "spacer-bottom", type: "spacer", position: { x: 0, y: RETURN_Y + 24 }, data: {}, selectable: false, focusable: false },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, layers, state, step, progress >= 1, trustEnabled]);

  const edges: Edge[] = useMemo(
    () =>
      edgeIds.map((id) => {
        const [source, target] = id.split("->");
        const r = ROUTE[id] ?? { sh: "r-s", th: "l-t" };
        return { id, source, target, sourceHandle: r.sh, targetHandle: r.th, type: "flow", data: r.data ?? {} };
      }),
    [edgeIds],
  );

  return (
    <PlaybackContext.Provider value={{ step, progress, edges: state.edges }}>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted-foreground)" />
          </marker>
        </defs>
      </svg>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={{ flow: FlowEdge }}
        colorMode={resolvedTheme === "light" ? "light" : "dark"}
        fitView
        fitViewOptions={{ padding: 0.06 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        edgesFocusable={false}
        nodesFocusable={false}
        zoomOnScroll={false}
        preventScrolling={false}
        minZoom={0.3}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        aria-label="Graphe des agents"
        style={{ background: "transparent" }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--border)" />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
    </PlaybackContext.Provider>
  );
}
