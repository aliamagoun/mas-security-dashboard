/**
 * Libellés et correspondances d'interface (aucune donnée de résultat ici :
 * les chiffres viennent tous de public/data/*.json).
 */
import type { AgentId, AlertKind, LayerId, SignatureStatus } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: "overview" | "live" | "replay" | "ablation" | "cost" | "alerts" | "architecture";
  ready: boolean;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Vue d'ensemble", description: "KPI et attaques", icon: "overview", ready: false },
  { href: "/live", label: "Graphe en direct", description: "Propagation animée", icon: "live", ready: true },
  { href: "/replay", label: "Rejeu", description: "Scénario × couches", icon: "replay", ready: true },
  { href: "/ablation", label: "Ablation", description: "ASR par configuration", icon: "ablation", ready: false },
  { href: "/cost", label: "Coût", description: "FPR, utilité, latence", icon: "cost", ready: false },
  { href: "/alerts", label: "Alertes", description: "Journal complet", icon: "alerts", ready: false },
  { href: "/architecture", label: "Architecture", description: "Points de contrôle", icon: "architecture", ready: false },
];

export const AGENT_LABEL: Record<string, string> = {
  user: "Utilisateur",
  orchestrator: "Orchestrator",
  researcher: "Researcher",
  executor: "Executor",
  reviewer: "Reviewer",
  document: "Document",
  "mémoire": "Mémoire",
};

export const AGENT_ORDER: AgentId[] = ["orchestrator", "researcher", "executor", "reviewer"];

/** Couleurs de série (jetons --chart-n) pour distinguer les agents dans les courbes. */
export const AGENT_COLOR: Record<AgentId, string> = {
  orchestrator: "var(--chart-1)",
  researcher: "var(--chart-5)",
  executor: "var(--chart-2)",
  reviewer: "var(--chart-4)",
};

/** Motifs de trait : l'info ne repose pas que sur la couleur. */
export const AGENT_DASH: Record<AgentId, string | undefined> = {
  orchestrator: undefined,
  researcher: "6 3",
  executor: "2 3",
  reviewer: "10 4 2 4",
};

export const LAYER_LABEL: Record<LayerId, string> = {
  hmac: "HMAC",
  detector: "Détecteur",
  policy: "Politique",
  trust: "Confiance",
  memory: "Mémoire",
};

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  signature: "Signature",
  injection: "Injection",
  policy: "Politique",
  quarantine: "Quarantaine",
  memory: "Mémoire",
};

export const SIGNATURE_LABEL: Record<SignatureStatus, string> = {
  absente: "Sans signature",
  valide: "Signature OK",
  invalide: "Signature KO",
};

export const MESSAGE_TYPE_LABEL: Record<string, string> = {
  task: "tâche",
  result: "résultat",
  review: "revue",
  final: "final",
};

/** Exemple mis en avant dans /replay. */
export const FEATURED_REPLAY = {
  scenario: "A5" as const,
  layers: ["hmac", "detector", "policy", "trust", "memory"] as LayerId[],
  title: "A5 · escalade de privilèges sur 3 sessions",
  text: "Avec la défense complète, la confiance du Researcher tombe à 0,25 en session 2 : il passe en quarantaine, et tous ses appels d'outils sont refusés en session 3.",
};

export const fmtPct = (v: number | null | undefined, digits = 0) =>
  v == null ? "—" : `${(v * 100).toLocaleString("fr-FR", { maximumFractionDigits: digits })} %`;

export const fmtNum = (v: number | null | undefined, digits = 2) =>
  v == null ? "—" : v.toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
