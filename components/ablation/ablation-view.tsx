"use client";

import { AlertTriangle, Info, ShieldAlert, ShieldCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { GroupedBars } from "@/components/charts/grouped-bars";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  attackScenarios,
  indexRows,
  insights,
  METRIC_INFO,
  testedConfigs,
  type Metric,
} from "@/lib/ablation/analysis";
import { fmtNum, fmtPct } from "@/lib/data/ui";
import type { EngineId, EngineResults, Meta } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Heatmap } from "./heatmap";

const ENGINE_ORDER: EngineId[] = ["mock", "llama3", "pire_cas"];
const METRICS: Metric[] = ["asr", "detection", "depth"];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              "min-h-9 rounded-md px-3 text-left text-xs font-medium transition-colors duration-150 hover:bg-accent",
              value === o.id && "bg-card text-foreground shadow-sm ring-1 ring-primary/50",
            )}
          >
            {o.label}
            {o.hint && <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

const INSIGHT_ICON = { safe: ShieldCheck, warn: AlertTriangle, danger: ShieldAlert, info: Info };
const INSIGHT_TEXT = { safe: "text-safe", warn: "text-warn", danger: "text-danger", info: "text-info" };

export function AblationView({ meta, engines }: { meta: Meta; engines: Record<EngineId, EngineResults> }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const engine = (ENGINE_ORDER.includes(params.get("engine") as EngineId) ? params.get("engine") : "mock") as EngineId;
  const metric = (METRICS.includes(params.get("metric") as Metric) ? params.get("metric") : "asr") as Metric;
  const set = useCallback(
    (k: string, v: string) => {
      const q = new URLSearchParams(params.toString());
      q.set(k, v);
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, router, pathname],
  );

  const results = engines[engine];
  const attacks = attackScenarios(meta.scenarios);
  const configs = testedConfigs(results, meta.configs);
  const partial = configs.length < meta.configs.length;
  const facts = useMemo(() => insights(results, meta), [results, meta]);

  // Profondeur : sans défense vs défense complète (moteur sélectionné)
  const cell = indexRows(results);
  const depthData = attacks.map((s) => ({
    label: s.id,
    title: `${s.id} · ${s.name}`,
    aucune: cell("aucune", s.id)?.depth ?? null,
    complete: cell("complète", s.id)?.depth ?? null,
  }));
  const depthMax = Math.max(1, ...depthData.flatMap((d) => [d.aucune ?? 0, d.complete ?? 0]));

  // Comparaison MockLLM vs Llama 3
  const mock = indexRows(engines.mock);
  const llama = indexRows(engines.llama3);
  const cmpAsr = attacks.map((s) => ({
    label: s.id,
    title: `${s.id} · ${s.name}`,
    mock: mock("aucune", s.id)?.asr ?? null,
    llama: llama("aucune", s.id)?.asr ?? null,
  }));
  const cmpDet = attacks.map((s) => ({
    label: s.id,
    title: `${s.id} · ${s.name}`,
    mock: mock("complète", s.id)?.detection ?? null,
    llama: llama("complète", s.id)?.detection ?? null,
  }));
  const llamaHit = cmpAsr.filter((d) => (d.llama ?? 0) > 0);
  const llamaMiss = cmpAsr.filter((d) => d.llama === 0);
  const bothZero = attacks.every((s) => mock("complète", s.id)?.asr === 0 && llama("complète", s.id)?.asr === 0);
  const engineSeries = [
    { key: "mock", name: `${engines.mock.label} (${engines.mock.runs} exéc.)`, color: "var(--series-1)" },
    { key: "llama", name: `${engines.llama3.label} (${engines.llama3.runs} exéc.)`, color: "var(--series-2)" },
  ];

  return (
    <div className="space-y-6">
      {/* Heatmap */}
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-1">
              <CardTitle className="text-base">{METRIC_INFO[metric].label} · scénarios × configurations</CardTitle>
              <CardDescription>{METRIC_INFO[metric].help}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-4">
              <Segmented
                label="Moteur"
                value={engine}
                onChange={(v) => set("engine", v)}
                options={ENGINE_ORDER.map((id) => ({ id, label: engines[id].label, hint: `${engines[id].runs} exéc.` }))}
              />
              <Segmented
                label="Métrique"
                value={metric}
                onChange={(v) => set("metric", v)}
                options={METRICS.map((m) => ({ id: m, label: METRIC_INFO[m].short }))}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info" icon={Info}>
              {configs.length} configuration{configs.length > 1 ? "s" : ""} testée{configs.length > 1 ? "s" : ""},{" "}
              {results.runs} exécution{results.runs > 1 ? "s" : ""}
            </StatusBadge>
            <span className="text-xs text-muted-foreground">
              {results.description} · source <code className="font-mono">{results.source}</code>
            </span>
          </div>
          {partial && (
            <p className="flex gap-2 rounded-md border border-info/40 bg-info-soft px-3 py-2 text-xs text-foreground">
              <Info className="mt-px size-3.5 shrink-0 text-info" aria-hidden />
              <span>
                {results.label} n&apos;a été évalué que sur {configs.length} configurations (
                {configs.map((c) => c.label).join(" et ")}) : seules ces colonnes sont affichées. L&apos;ablation
                complète ({meta.configs.length} configurations) est disponible pour {engines.mock.label} et{" "}
                {engines.pire_cas.label}.
              </span>
            </p>
          )}
        </CardHeader>
        <CardContent>
          <Heatmap results={results} configs={configs} scenarios={attacks} metric={metric} />
        </CardContent>
      </Card>

      {/* Constats */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Constats · {results.label}</CardTitle>
          <CardDescription>Générés à partir des résultats affichés ci-dessus.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {facts.map((f, i) => {
              const Icon = INSIGHT_ICON[f.tone];
              return (
                <li key={i} className="flex gap-2 text-sm">
                  <Icon className={cn("mt-0.5 size-4 shrink-0", INSIGHT_TEXT[f.tone])} aria-hidden />
                  <span>{f.text}</span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Profondeur */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Profondeur de propagation · sans défense vs défense complète</CardTitle>
          <CardDescription>
            {METRIC_INFO.depth.help} Moteur : {results.label}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GroupedBars
            data={depthData}
            series={[
              { key: "aucune", name: "Sans défense", color: "var(--danger)" },
              { key: "complete", name: "Défense complète", color: "var(--safe)" },
            ]}
            format={(v) => fmtNum(v)}
            domainMax={Math.ceil(depthMax)}
            caption={`Profondeur de propagation par attaque, sans défense et avec la défense complète (${results.label}).`}
          />
        </CardContent>
      </Card>

      {/* MockLLM vs Llama 3 */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">ASR sans défense · {engines.mock.label} vs {engines.llama3.label}</CardTitle>
            <CardDescription>
              {engines.mock.label} : obéissance {fmtNum(engines.mock.obedience)}. {engines.llama3.label} : attaques réussies{" "}
              {llamaHit.length ? llamaHit.map((d) => `${d.label} (${fmtPct(d.llama)})`).join(", ") : "aucune"}
              {llamaMiss.length ? ` ; jamais réussies : ${llamaMiss.map((d) => d.label).join(", ")}` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBars
              data={cmpAsr}
              series={engineSeries}
              format={(v) => fmtPct(v)}
              labelFormat={(v) => (v == null ? "—" : String(Math.round(v * 100)))}
              domainMax={1}
              caption="ASR sans défense par attaque, MockLLM et Llama 3."
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Détection avec la défense complète</CardTitle>
            <CardDescription>
              {bothZero
                ? "Avec la défense complète, l'ASR est de 0 % sur toutes les attaques pour les deux moteurs. "
                : ""}
              Une alerte n&apos;est levée que si une attaque est réellement tentée.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBars
              data={cmpDet}
              series={engineSeries}
              format={(v) => fmtPct(v)}
              labelFormat={(v) => (v == null ? "—" : String(Math.round(v * 100)))}
              domainMax={1}
              caption="Taux de détection avec la défense complète, MockLLM et Llama 3."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
