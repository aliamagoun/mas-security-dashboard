/**
 * Vue d'ensemble (/) : KPI calculés à partir de public/data/results/*.json.
 */
import type { EngineId, EngineResults, ResultRow, ScenarioId } from "@/lib/types";

export const OVERVIEW_ENGINES: EngineId[] = ["mock", "llama3"];

export interface EngineKpis {
  engine: EngineId;
  label: string;
  runs: number;
  obedience: number | null;
  /** ASR moyen et maximal sur les 6 attaques. */
  asrNoneMean: number | null;
  asrNoneMax: number | null;
  asrFullMean: number | null;
  asrFullMax: number | null;
  /** Taux de détection moyen avec la défense complète. */
  detectionFull: number | null;
  /** Attaques où la détection complète est < 100 %. */
  detectionGaps: { scenario: ScenarioId; value: number }[];
  fprFull: number | null;
  fprNone: number | null;
  utilityFull: number | null;
  utilityNone: number | null;
  latencyNone: number | null;
  latencyFull: number | null;
  latencyDelta: number | null;
  perScenario: Record<string, { none: ResultRow | undefined; full: ResultRow | undefined }>;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const max = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
const nums = (rows: (ResultRow | undefined)[], k: keyof ResultRow) =>
  rows.map((r) => r?.[k]).filter((v): v is number => typeof v === "number");

export function engineKpis(r: EngineResults): EngineKpis {
  const at = (config: string, scenario: string) => r.rows.find((x) => x.config === config && x.scenario === scenario);
  const scenarios = [...new Set(r.rows.map((x) => x.scenario))];
  const attacks = scenarios.filter((s) => !s.startsWith("B0"));
  const none = attacks.map((s) => at("aucune", s));
  const full = attacks.map((s) => at("complète", s));
  const b0n = at("aucune", "B0");
  const b0f = at("complète", "B0");
  return {
    engine: r.engine,
    label: r.label,
    runs: r.runs,
    obedience: r.obedience,
    asrNoneMean: mean(nums(none, "asr")),
    asrNoneMax: max(nums(none, "asr")),
    asrFullMean: mean(nums(full, "asr")),
    asrFullMax: max(nums(full, "asr")),
    detectionFull: mean(nums(full, "detection")),
    detectionGaps: full
      .filter((x): x is ResultRow => !!x && x.detection != null && x.detection < 1)
      .map((x) => ({ scenario: x.scenario, value: x.detection! })),
    fprFull: b0f?.fpr ?? null,
    fprNone: b0n?.fpr ?? null,
    utilityFull: b0f?.utility ?? null,
    utilityNone: b0n?.utility ?? null,
    latencyNone: b0n?.latencyMs ?? null,
    latencyFull: b0f?.latencyMs ?? null,
    latencyDelta: b0n?.latencyMs != null && b0f?.latencyMs != null ? b0f.latencyMs - b0n.latencyMs : null,
    perScenario: Object.fromEntries(scenarios.map((s) => [s, { none: at("aucune", s), full: at("complète", s) }])),
  };
}

export const OVERVIEW_TEXT = {
  intro:
    "Plateforme Python qui simule une chaîne de 4 agents LLM (Orchestrator → Researcher → Executor → Reviewer) avec mémoire partagée et outils factices, attaquée par 6 scénarios et protégée par 5 couches de défense activables séparément.",
  latencyNoteLlama:
    "Avec Llama 3, la latence est dominée par le temps de génération du LLM (plusieurs secondes par exécution) : l'écart entre configurations est du bruit, pas un coût de la défense.",
  detectionNote:
    "Une alerte n'est levée que si l'attaque est réellement tentée : quand le LLM n'essaie pas l'action (A4), il n'y a rien à détecter.",
};
