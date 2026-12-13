/**
 * Journal des alertes (/alerts) : filtres, tri, pagination et export CSV.
 * Les alertes viennent de public/data/alerts.json (export_results.py).
 */
import type { AlertRecord, ConfigMeta, LayerId } from "@/lib/types";
import { comboKey, layersParam } from "./traces";

export const ALERTS_URL = "/data/alerts.json";
export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

/** Origine d'une alerte (champ engine). */
export const ALERT_SOURCE_LABEL: Record<string, string> = {
  "mock-trace": "Traces de rejeu (MockLLM)",
  mock: "run_eval · MockLLM",
  llama3: "run_eval · Llama 3",
  pire_cas: "run_eval · pire cas",
};

export type SortKey = "id" | "agent" | "session" | "layer" | "rule" | "scenario" | "score" | "source";
export const SORT_KEYS: SortKey[] = ["id", "agent", "session", "layer", "rule", "scenario", "score", "source"];

/** Filtres conservés dans l'URL (clé de paramètre → champ). */
export const FILTER_KEYS = ["agent", "session", "layer", "rule", "scenario", "source"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export interface AlertRow extends AlertRecord {
  /** Score extrait du détail : score du détecteur ou score de confiance. */
  score: number | null;
  scoreKind: "détecteur" | "confiance" | null;
  source: string;
  replayHref: string;
  /** Texte en minuscules pour la recherche plein texte. */
  haystack: string;
}

const DETECTOR_SCORE = /score\s+(\d+(?:[.,]\d+)?)/i;
const TRUST_SCORE = /confiance\s*=\s*(\d+(?:[.,]\d+)?)/i;

export function parseScore(detail: string): { score: number | null; scoreKind: AlertRow["scoreKind"] } {
  const d = DETECTOR_SCORE.exec(detail);
  if (d) return { score: Number(d[1].replace(",", ".")), scoreKind: "détecteur" };
  const t = TRUST_SCORE.exec(detail);
  if (t) return { score: Number(t[1].replace(",", ".")), scoreKind: "confiance" };
  return { score: null, scoreKind: null };
}

/** Couches actives pour une alerte : champ layers (traces) ou configuration run_eval. */
export function alertLayers(a: AlertRecord, configs: ConfigMeta[]): LayerId[] {
  if (a.layers) return a.layers;
  return configs.find((c) => c.id === a.config)?.layers ?? [];
}

export function enrich(alerts: AlertRecord[], configs: ConfigMeta[], labels: (a: AlertRecord) => string): AlertRow[] {
  return alerts.map((a) => {
    const layers = alertLayers(a, configs);
    const q = new URLSearchParams({ s: a.scenario, l: layersParam(layers) });
    return {
      ...a,
      ...parseScore(a.detail),
      source: a.engine,
      replayHref: `/replay?${q.toString()}`,
      haystack: `${labels(a)} ${a.rule} ${a.detail} ${a.config} ${comboKey(layers)}`.toLowerCase(),
    };
  });
}

export type Filters = Partial<Record<FilterKey, string>>;

export function applyFilters(rows: AlertRow[], f: Filters, q: string): AlertRow[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(
    (r) =>
      (!f.agent || r.agent === f.agent) &&
      (!f.session || String(r.session) === f.session) &&
      (!f.layer || r.layer === f.layer) &&
      (!f.rule || r.rule === f.rule) &&
      (!f.scenario || r.scenario === f.scenario) &&
      (!f.source || r.source === f.source) &&
      terms.every((t) => r.haystack.includes(t)),
  );
}

export function sortRows(rows: AlertRow[], key: SortKey, dir: "asc" | "desc", display: (r: AlertRow, k: SortKey) => string): AlertRow[] {
  const sign = dir === "asc" ? 1 : -1;
  const num = key === "id" || key === "session" || key === "score";
  return [...rows].sort((a, b) => {
    let c: number;
    if (num) {
      const va = (a[key] as number | null) ?? -Infinity;
      const vb = (b[key] as number | null) ?? -Infinity;
      c = va - vb;
    } else {
      c = display(a, key).localeCompare(display(b, key), "fr", { sensitivity: "base" });
    }
    return c !== 0 ? c * sign : a.id - b.id;
  });
}

/** CSV UTF-8 avec BOM (Excel), séparateur « ; ». */
export function toCsv(header: string[], lines: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    const s = v == null ? "" : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [header, ...lines].map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}

export function downloadText(name: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
