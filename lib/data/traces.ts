/**
 * Accès client aux traces.
 * 1. Exécution live : API Python (api/simulate.py, fonction serverless Vercel).
 * 2. Secours : trace précalculée public/data/traces/<SC>__<combo>.json.
 */
import type { LayerId, ScenarioId, Trace, TraceSource } from "@/lib/types";

export const LAYER_ORDER: LayerId[] = ["hmac", "detector", "policy", "trust", "memory"];

/** Base de l'API : même origine par défaut ; en dev local, NEXT_PUBLIC_API_BASE=http://localhost:8000. */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";
const API_TIMEOUT_MS = 6000;

/** Clé canonique d'une combinaison (même règle que tracer.combo_key en Python). */
export function comboKey(layers: Iterable<LayerId>): string {
  const on = new Set(layers);
  const k = LAYER_ORDER.filter((l) => on.has(l));
  return k.length ? k.join("_") : "aucune";
}

export function traceUrl(scenario: ScenarioId, layers: Iterable<LayerId>): string {
  return `/data/traces/${scenario}__${comboKey(layers)}.json`;
}

export function apiUrl(scenario: ScenarioId, layers: Iterable<LayerId>): string {
  const q = new URLSearchParams({ scenario, layers: comboKey(layers).replaceAll("_", ",") });
  return `${API_BASE}/api/simulate?${q.toString()}`;
}

export interface LoadedTrace {
  trace: Trace;
  source: TraceSource;
  /** Raison du repli sur la trace précalculée, le cas échéant. */
  fallbackReason: string | null;
  url: string;
}

function isTrace(x: unknown): x is Trace {
  return !!x && typeof x === "object" && Array.isArray((x as Trace).messages) && Array.isArray((x as Trace).events);
}

async function fromApi(scenario: ScenarioId, layers: LayerId[]): Promise<Trace> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
  try {
    const r = await fetch(apiUrl(scenario, layers), { signal: ctrl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`API : HTTP ${r.status}`);
    const data: unknown = await r.json();
    if (!isTrace(data)) throw new Error("API : réponse inattendue");
    return data;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new Error(`API : pas de réponse en ${API_TIMEOUT_MS / 1000} s`);
    throw e instanceof SyntaxError ? new Error("API : réponse non JSON") : e;
  } finally {
    clearTimeout(timer);
  }
}

async function fromFile(scenario: ScenarioId, layers: LayerId[]): Promise<Trace> {
  const url = traceUrl(scenario, layers);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Trace introuvable (${r.status}) : ${url}`);
  return (await r.json()) as Trace;
}

const cache = new Map<string, Promise<LoadedTrace>>();

/** Charge une trace : API en priorité, trace précalculée en secours. */
export function loadTrace(scenario: ScenarioId, layers: LayerId[]): Promise<LoadedTrace> {
  const key = `${scenario}__${comboKey(layers)}`;
  if (!cache.has(key)) {
    const p = fromApi(scenario, layers)
      .then<LoadedTrace>((trace) => ({ trace, source: "api", fallbackReason: null, url: apiUrl(scenario, layers) }))
      .catch(async (err: Error) => ({
        trace: await fromFile(scenario, layers),
        source: "precomputed" as const,
        fallbackReason: err.message,
        url: traceUrl(scenario, layers),
      }));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}

/** Lit le paramètre d'URL `l` (couches séparées par des virgules, ou "aucune"). */
export function parseLayersParam(v: string | null, fallback: LayerId[]): LayerId[] {
  if (v === null) return fallback;
  if (v === "" || v === "aucune") return [];
  const set = new Set(v.split(","));
  return LAYER_ORDER.filter((l) => set.has(l));
}

export function layersParam(layers: Iterable<LayerId>): string {
  return comboKey(layers).replaceAll("_", ",");
}
