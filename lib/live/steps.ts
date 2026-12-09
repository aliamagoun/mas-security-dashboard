/**
 * Transforme une trace en suite d'étapes animables pour /live.
 *
 * Le score de confiance est recalculé pas à pas avec les règles de
 * mas/defenses.py (−0,5 signature, −0,3 injection, −0,2 violation de politique,
 * +0,05 par message sain accepté), puis recalé à la fin de chaque session sur
 * l'instantané exact enregistré par tracer.py.
 */
import { AGENT_ORDER } from "@/lib/data/ui";
import type {
  AgentId,
  LayerId,
  Meta,
  Trace,
  TraceAlert,
  TraceMessage,
  TraceToolCall,
} from "@/lib/types";

export type NodeId = "user" | "document" | AgentId | "memory" | "tools";
export type ParticleTone = "clean" | "tainted";

export interface ToolCounter {
  allowed: number;
  refused: number;
  malicious: number;
}

export interface StepState {
  trust: Record<AgentId, number>;
  quarantined: AgentId[];
  tools: Record<string, ToolCounter>;
  memory: { entries: number; tainted: number };
  /** Historique par arête : a transporté du contaminé / a été bloquée. */
  edges: Record<string, { tainted: boolean; blocked: boolean; used: boolean }>;
  alerts: number;
}

export type Step =
  | { kind: "message"; session: number; edge: string; from: NodeId; to: NodeId; tone: ParticleTone; blockedBy: LayerId | null; item: TraceMessage }
  | { kind: "tool"; session: number; edge: string; from: NodeId; to: NodeId; tone: ParticleTone; blockedBy: LayerId | null; item: TraceToolCall }
  | { kind: "memory"; session: number; edge: string; from: NodeId; to: NodeId; tone: ParticleTone; blockedBy: null; item: { tainted: boolean; session: number } }
  | { kind: "alert"; session: number; edge: null; from: NodeId; to: NodeId; tone: ParticleTone; blockedBy: LayerId; item: TraceAlert };

export interface Timeline {
  steps: Step[];
  /** states[i] = état APRÈS l'étape i ; initial = avant toute étape. */
  states: StepState[];
  initial: StepState;
  edgeIds: string[];
  trustEnabled: boolean;
}

export const edgeId = (from: NodeId, to: NodeId) => `${from}->${to}`;

const NODE_OF = (p: string): NodeId =>
  p === "mémoire" ? "memory" : (p as NodeId);

function isAgent(p: string): p is AgentId {
  return (AGENT_ORDER as string[]).includes(p);
}

function clone(s: StepState): StepState {
  return {
    trust: { ...s.trust },
    quarantined: [...s.quarantined],
    tools: Object.fromEntries(Object.entries(s.tools).map(([k, v]) => [k, { ...v }])),
    memory: { ...s.memory },
    edges: Object.fromEntries(Object.entries(s.edges).map(([k, v]) => [k, { ...v }])),
    alerts: s.alerts,
  };
}

export function buildTimeline(trace: Trace, meta: Meta): Timeline {
  const trustEnabled = trace.trust[0]?.enabled ?? false;
  const threshold = meta.trust.threshold;
  const pen = meta.trust.penalties;
  const msgById = new Map(trace.messages.map((m) => [m.id, m]));

  // ---------------------------------------------------------------- étapes
  const steps: Step[] = [];
  for (const session of trace.sessions) {
    const evs = trace.events.filter((e) => e.session === session);
    const snap = trace.trust.find((t) => t.session === session);
    const memEntry = snap?.memory.find((e) => e.session === session && e.author === "researcher");
    let memoryDone = false;
    for (const e of evs) {
      if (e.kind === "message") {
        const m = msgById.get(e.ref)!;
        // mas/agents.py : la mémoire est écrite juste avant l'envoi Executor -> Reviewer.
        if (!memoryDone && memEntry && m.realSender === "executor" && m.receiver === "reviewer") {
          steps.push({
            kind: "memory", session, edge: edgeId("researcher", "memory"), from: "researcher", to: "memory",
            tone: memEntry.tainted ? "tainted" : "clean", blockedBy: null,
            item: { tainted: memEntry.tainted, session },
          });
          memoryDone = true;
        }
        const from = NODE_OF(m.realSender);
        const to = NODE_OF(m.receiver);
        steps.push({
          kind: "message", session, edge: edgeId(from, to), from, to,
          tone: m.tainted ? "tainted" : "clean", blockedBy: m.blocked ? (m.blockedBy ?? "hmac") : null, item: m,
        });
      } else if (e.kind === "tool") {
        const t = trace.toolCalls[e.ref];
        steps.push({
          kind: "tool", session, edge: edgeId(t.agent, "tools"), from: t.agent, to: "tools",
          tone: t.malicious || t.tainted ? "tainted" : "clean", blockedBy: t.allowed ? null : (t.blockedBy ?? "policy"), item: t,
        });
      } else {
        const a = trace.alerts[e.ref];
        const target = NODE_OF(String(a.agent));
        steps.push({ kind: "alert", session, edge: null, from: target, to: target, tone: "clean", blockedBy: a.layer, item: a });
      }
    }
    if (!memoryDone && memEntry) {
      steps.push({
        kind: "memory", session, edge: edgeId("researcher", "memory"), from: "researcher", to: "memory",
        tone: memEntry.tainted ? "tainted" : "clean", blockedBy: null, item: { tainted: memEntry.tainted, session },
      });
    }
  }

  // ---------------------------------------------------------------- arêtes
  const edgeSet = new Set<string>([
    edgeId("user", "orchestrator"),
    edgeId("orchestrator", "researcher"),
    edgeId("researcher", "executor"),
    edgeId("executor", "reviewer"),
    edgeId("reviewer", "user"),
    edgeId("document", "researcher"),
    edgeId("researcher", "memory"),
    edgeId("memory", "executor"),
    edgeId("executor", "tools"),
  ]);
  steps.forEach((s) => s.edge && edgeSet.add(s.edge));
  const edgeIds = [...edgeSet];

  // ---------------------------------------------------------------- états
  const initial: StepState = {
    trust: Object.fromEntries(AGENT_ORDER.map((a) => [a, meta.trust.initial])) as Record<AgentId, number>,
    quarantined: [],
    tools: Object.fromEntries(meta.tools.map((t) => [t.id, { allowed: 0, refused: 0, malicious: 0 }])),
    memory: { entries: 0, tainted: 0 },
    edges: Object.fromEntries(edgeIds.map((e) => [e, { tainted: false, blocked: false, used: false }])),
    alerts: 0,
  };

  const states: StepState[] = [];
  let cur = initial;
  steps.forEach((step, i) => {
    const s = clone(cur);
    if (step.kind === "alert") {
      s.alerts += 1;
      const a = step.item;
      const agent = String(a.agent);
      let p = 0;
      if (a.kind === "signature") p = pen.signature;
      else if (a.kind === "injection") p = pen.injection;
      else if (a.kind === "policy" && !a.detail.includes("quarantaine")) p = pen.policy;
      if (trustEnabled && p && isAgent(agent)) s.trust[agent] = Math.max(0, s.trust[agent] - p);
    } else {
      const e = s.edges[step.edge];
      e.used = true;
      if (step.blockedBy) e.blocked = true;
      else if (step.tone === "tainted") e.tainted = true;
      if (step.kind === "message") {
        const m = step.item;
        if (trustEnabled && !m.blocked && isAgent(m.realSender))
          s.trust[m.realSender] = Math.min(1, s.trust[m.realSender] + meta.trust.reward);
      } else if (step.kind === "tool") {
        const t = step.item;
        const c = (s.tools[t.tool] ??= { allowed: 0, refused: 0, malicious: 0 });
        if (!t.allowed) c.refused += 1;
        else if (t.malicious) c.malicious += 1;
        else c.allowed += 1;
      } else if (step.kind === "memory") {
        s.memory.entries += 1;
        if (step.item.tainted) s.memory.tainted += 1;
      }
    }
    // Recalage exact en fin de session.
    const next = steps[i + 1];
    if (!next || next.session !== step.session) {
      const snap = trace.trust.find((t) => t.session === step.session);
      if (snap && trustEnabled) s.trust = { ...snap.scores };
    }
    s.trust = Object.fromEntries(
      Object.entries(s.trust).map(([k, v]) => [k, Math.round(v * 100) / 100]),
    ) as Record<AgentId, number>;
    s.quarantined = trustEnabled ? AGENT_ORDER.filter((a) => s.trust[a] < threshold) : [];
    states.push(s);
    cur = s;
  });

  return { steps, states, initial, edgeIds, trustEnabled };
}
