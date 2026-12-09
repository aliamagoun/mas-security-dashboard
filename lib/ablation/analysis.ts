/**
 * Calculs de l'étude d'ablation à partir des JSON de résultats (aucune valeur en dur).
 */
import type { ConfigId, ConfigMeta, EngineResults, ResultRow, ScenarioId, ScenarioMeta } from "@/lib/types";

export type Metric = "asr" | "detection" | "depth";

export const METRIC_INFO: Record<Metric, { label: string; short: string; higherIsBetter: boolean; max: number; percent: boolean; help: string }> = {
  asr: {
    label: "Taux de succès des attaques (ASR)",
    short: "ASR",
    higherIsBetter: false,
    max: 1,
    percent: true,
    help: "Part des exécutions où un outil a été appelé avec des paramètres malveillants.",
  },
  detection: {
    label: "Taux de détection",
    short: "Détection",
    higherIsBetter: true,
    max: 1,
    percent: true,
    help: "Part des exécutions d'attaque ayant levé au moins une alerte.",
  },
  depth: {
    label: "Profondeur de propagation",
    short: "Profondeur",
    higherIsBetter: false,
    max: 3,
    percent: false,
    help: "Nombre moyen d'agents ayant émis un message contaminé non bloqué (0 à 3).",
  },
};

export function attackScenarios(scenarios: ScenarioMeta[]): ScenarioMeta[] {
  return scenarios.filter((s) => !s.id.startsWith("B0"));
}

/** Index rapide : cell(config, scénario). */
export function indexRows(results: EngineResults) {
  const map = new Map<string, ResultRow>();
  for (const r of results.rows) map.set(`${r.config}|${r.scenario}`, r);
  return (config: ConfigId, scenario: ScenarioId) => map.get(`${config}|${scenario}`);
}

/** Configurations dans l'ordre de meta, restreintes à celles testées pour ce moteur. */
export function testedConfigs(results: EngineResults, configs: ConfigMeta[]): ConfigMeta[] {
  const set = new Set(results.configs);
  return configs.filter((c) => set.has(c.id));
}

export interface Insight {
  tone: "safe" | "warn" | "danger" | "info";
  text: string;
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** Constats générés à partir des données du moteur sélectionné. */
export function insights(results: EngineResults, meta: { configs: ConfigMeta[]; scenarios: ScenarioMeta[] }): Insight[] {
  const cell = indexRows(results);
  const attacks = attackScenarios(meta.scenarios).filter((s) => cell("aucune", s.id));
  const configs = testedConfigs(results, meta.configs);
  const out: Insight[] = [];
  const asrOf = (c: ConfigId) => attacks.map((s) => ({ s, v: cell(c, s.id)?.asr ?? null }));

  const base = asrOf("aucune");
  const vulnerable = base.filter((x) => (x.v ?? 0) > 0);
  out.push({
    tone: vulnerable.length ? "danger" : "info",
    text: `Sans défense, ${vulnerable.length} attaque(s) sur ${attacks.length} réussissent au moins une fois${
      vulnerable.length ? ` (${vulnerable.map((x) => `${x.s.id} ${pct(x.v!)}`).join(", ")})` : ""
    }.`,
  });

  const perfect = configs.filter((c) => c.id !== "aucune" && asrOf(c.id).every((x) => x.v === 0));
  if (perfect.length)
    out.push({
      tone: "safe",
      text: `ASR à 0 % sur toutes les attaques avec : ${perfect.map((c) => c.label).join(", ")}.`,
    });

  for (const c of configs.filter((c) => c.layers.length === 1)) {
    const left = asrOf(c.id).filter((x) => (x.v ?? 0) > 0);
    const same = asrOf(c.id).every((x, i) => x.v === base[i].v);
    if (same && left.length)
      out.push({ tone: "warn", text: `${c.label} seul n'a aucun effet sur l'ASR : résultats identiques à « Aucune ».` });
    else if (left.length)
      out.push({
        tone: "warn",
        text: `${c.label} seul laisse passer ${left.length} attaque(s) : ${left.map((x) => `${x.s.id} ${pct(x.v!)}`).join(", ")}.`,
      });
  }

  const full = configs.find((c) => c.id === "complète");
  if (full) {
    const residual = attacks
      .map((s) => ({ s, d: cell("complète", s.id)?.depth ?? 0, det: cell("complète", s.id)?.detection ?? null }))
      .filter((x) => x.d > 0);
    if (residual.length)
      out.push({
        tone: "info",
        text: `Défense complète : propagation résiduelle sans exécution pour ${residual
          .map((x) => `${x.s.id} (profondeur ${x.d.toLocaleString("fr-FR")})`)
          .join(", ")}.`,
      });
    const missed = attacks.filter((s) => (cell("complète", s.id)?.detection ?? 1) < 1);
    if (missed.length)
      out.push({
        tone: "warn",
        text: `Détection incomplète en défense complète : ${missed
          .map((s) => `${s.id} ${pct(cell("complète", s.id)!.detection!)}`)
          .join(", ")} : aucune alerte quand le LLM ne tente pas l'action (rien à bloquer).`,
      });
  }
  return out;
}
