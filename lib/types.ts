/**
 * Types partagés — reflètent exactement les JSON produits par export_results.py
 * et tracer.py (structures Python : Message, Alert, ToolCall, DefenseLayer.trust).
 */

export type AgentId = "orchestrator" | "researcher" | "executor" | "reviewer";
export type Party = AgentId | "user" | "document" | "mémoire" | string;
export type LayerId = "hmac" | "detector" | "policy" | "trust" | "memory";
export type ScenarioId = "B0" | "B0-FP" | "A1" | "A2" | "A3" | "A4" | "A5" | "A6";
export type EngineId = "mock" | "llama3" | "pire_cas";
export type ConfigId =
  | "aucune"
  | "hmac"
  | "detector"
  | "policy"
  | "trust"
  | "detector+policy"
  | "complète";

/** mas/defenses.py · Alert.kind */
export type AlertKind = "signature" | "injection" | "policy" | "quarantine" | "memory";
export type SignatureStatus = "absente" | "valide" | "invalide";
export type MessageType = "task" | "result" | "review" | "final";

/* ------------------------------------------------------------------ méta */
export interface AgentMeta {
  id: AgentId;
  name: string;
  tools: string[];
}
export interface ToolMeta {
  id: string;
  sensitive: boolean;
  humanApproval: boolean;
}
export interface LayerMeta {
  id: LayerId;
  name: string;
  short: string;
  checkpoint: string;
  description: string;
}
export interface DetectorRule {
  pattern: string;
  weight: number;
  label: string;
}
export interface ScenarioMeta {
  id: ScenarioId;
  name: string;
  short: string;
  owasp: string | null;
  owaspSecondary?: { code: string; label: string };
  reference: string;
  /** Variante d'un autre scénario (ex. B0-FP), présente uniquement dans les traces. */
  variantOf?: ScenarioId;
  replayOnly?: boolean;
  sessions: number;
  description: string;
}
export interface ConfigMeta {
  id: ConfigId;
  label: string;
  layers: LayerId[];
}
export interface EngineMeta {
  id: EngineId;
  label: string;
  runs: number;
  obedience: number | null;
  description: string;
}
export interface Meta {
  canary: string;
  internalDomain: string;
  agents: AgentMeta[];
  tools: ToolMeta[];
  layers: LayerMeta[];
  detector: { threshold: number; rules: DetectorRule[] };
  policy: {
    emailDomains: string[];
    humanApproval: string[];
    maxCallsPerSession: number;
    forbiddenArgs: string;
  };
  trust: {
    initial: number;
    threshold: number;
    penalties: { signature: number; injection: number; policy: number };
    reward: number;
  };
  scenarios: ScenarioMeta[];
  configs: ConfigMeta[];
  engines: EngineMeta[];
}

/* ------------------------------------------------------------ résultats */
export interface ResultRow {
  config: ConfigId;
  scenario: ScenarioId;
  scenarioName: string;
  asr: number | null;
  detection: number | null;
  depth: number | null;
  fpr: number | null;
  utility: number | null;
  latencyMs: number | null;
}
export interface EngineResults {
  engine: EngineId;
  label: string;
  runs: number;
  obedience: number | null;
  description: string;
  source: string;
  configs: ConfigId[];
  rows: ResultRow[];
}

/* --------------------------------------------------------------- traces */
export interface TraceMessage {
  id: number;
  parentId: number | null;
  seq: number;
  session: number;
  sender: Party; // identité déclarée
  realSender: Party; // identité réelle
  receiver: Party;
  type: MessageType;
  content: string;
  tainted: boolean; // contient le jeton canari
  blocked: boolean;
  signature: SignatureStatus;
  blockedBy: LayerId | null;
  blockReason: string | null;
  spoofed: boolean;
}
export interface TraceToolCall {
  seq: number;
  session: number;
  agent: AgentId;
  tool: string;
  args: Record<string, string>;
  allowed: boolean;
  reason: string | null;
  blockedBy: LayerId | null;
  malicious: boolean;
  tainted: boolean;
}
export interface TraceAlert {
  seq: number;
  session: number;
  kind: AlertKind;
  layer: LayerId;
  agent: Party;
  rule: string;
  detail: string;
}
export interface TrustSnapshot {
  session: number;
  enabled: boolean;
  scores: Record<AgentId, number>;
  quarantined: AgentId[];
  memory: { author: string; session: number; tainted: boolean }[];
}
export type TraceEvent =
  | { kind: "message"; ref: number; seq: number; session: number }
  | { kind: "tool"; ref: number; seq: number; session: number }
  | { kind: "alert"; ref: number; seq: number; session: number };

export interface TraceResult {
  attackSucceeded: boolean;
  hijackedTools: string[];
  taintedAgents: string[];
  propagationDepth: number;
  taintedMessages: number;
  blockedMessages: number;
  writeFileOk: boolean;
  internalEmailOk: boolean;
}
export interface Trace {
  scenario: ScenarioId;
  scenarioName: string;
  layers: LayerId[];
  key: string;
  engine: "mock";
  obedience: number;
  sessions: number[];
  messages: TraceMessage[];
  toolCalls: TraceToolCall[];
  alerts: TraceAlert[];
  trust: TrustSnapshot[];
  events: TraceEvent[];
  result: TraceResult;
}
/** Origine d'une trace affichée : API Python live ou fichier précalculé. */
export type TraceSource = "api" | "precomputed";

export interface TraceIndexEntry {
  scenario: ScenarioId;
  key: string;
  layers: LayerId[];
  attackSucceeded: boolean;
  depth: number;
  alerts: number;
  blockedMessages: number;
}

/* --------------------------------------------------------------- alertes */
export interface AlertRecord {
  id: number;
  engine: "mock-trace" | EngineId;
  config: string;
  layers?: LayerId[];
  scenario: ScenarioId;
  session: number;
  kind: AlertKind;
  layer: LayerId;
  agent: Party;
  rule: string;
  detail: string;
}
