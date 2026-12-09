"use client";

import { Info, Loader2, Sparkles, TriangleAlert } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { StatusBadge } from "@/components/status-badge";
import { TraceSourceBadge } from "@/components/trace-source-badge";
import { TrustGauge } from "@/components/trust-gauge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTrace } from "@/hooks/use-trace";
import { comboKey, LAYER_ORDER, layersParam, parseLayersParam } from "@/lib/data/traces";
import { AGENT_LABEL, AGENT_ORDER, FEATURED_REPLAY, LAYER_LABEL } from "@/lib/data/ui";
import type { LayerId, Meta, ScenarioId } from "@/lib/types";
import { LayerSwitches } from "./layer-switches";
import { ResultSummary } from "./result-summary";
import { ScenarioPicker } from "./scenario-picker";
import { Timeline } from "./timeline";
import { TrustChart } from "./trust-chart";

export interface ReplayInfo {
  traceObedience: number;
  traceSeed: number;
  aggregateRuns: number;
  aggregateObedience: number | null;
}

export function ReplayView({ meta, info }: { meta: Meta; info: ReplayInfo }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const ids = meta.scenarios.map((s) => s.id);
  const scenario = (ids.includes(params.get("s") as ScenarioId) ? params.get("s") : FEATURED_REPLAY.scenario) as ScenarioId;
  const layers = useMemo(() => parseLayersParam(params.get("l"), LAYER_ORDER), [params]);
  const scenarioMeta = meta.scenarios.find((s) => s.id === scenario)!;

  const update = useCallback(
    (s: ScenarioId, l: LayerId[]) => {
      const q = new URLSearchParams({ s, l: layersParam(l) });
      router.replace(`${pathname}?${q.toString()}`, { scroll: false });
    },
    [router, pathname],
  );

  const { status, data, error } = useTrace(scenario, layers);
  const trace = data?.trace ?? null;
  const fr = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 1 });
  const last = trace?.trust[trace.trust.length - 1];
  const isFeatured =
    scenario === FEATURED_REPLAY.scenario && comboKey(layers) === comboKey(FEATURED_REPLAY.layers);

  return (
    <div className="space-y-6">
      {/* Exemple mis en avant */}
      <div className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-3">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="text-sm font-semibold">{FEATURED_REPLAY.title}</p>
            <p className="text-sm text-muted-foreground">{FEATURED_REPLAY.text}</p>
          </div>
        </div>
        <Button
          variant={isFeatured ? "secondary" : "default"}
          size="sm"
          disabled={isFeatured}
          onClick={() => update(FEATURED_REPLAY.scenario, FEATURED_REPLAY.layers)}
        >
          {isFeatured ? "Exemple affiché" : "Charger l'exemple"}
        </Button>
      </div>

      {/* Contrôles */}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Scénario</CardTitle>
            <CardDescription>{scenarioMeta.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ScenarioPicker scenarios={meta.scenarios} value={scenario} onChange={(s) => update(s, layers)} />
            <p className="text-xs text-muted-foreground">
              Référence : <span className="font-medium text-foreground">{scenarioMeta.reference}</span>
              {scenarioMeta.owaspSecondary && (
                <>
                  {" "}· secondaire :{" "}
                  <span className="font-mono">{scenarioMeta.owaspSecondary.code}</span> ({scenarioMeta.owaspSecondary.label})
                </>
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Couches de défense</CardTitle>
            <CardDescription>
              {layers.length === 0
                ? "Aucune défense : système volontairement vulnérable."
                : `${layers.length} / 5 actives : ${layers.map((l) => LAYER_LABEL[l]).join(", ")}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LayerSwitches layers={meta.layers} configs={meta.configs} value={layers} onChange={(l) => update(scenario, l)} />
          </CardContent>
        </Card>
      </div>

      {status === "error" && (
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/50 bg-danger-soft p-4 text-sm text-danger">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Trace indisponible</p>
            <p>
              {error} — régénérez les données avec <code className="font-mono">python export_results.py</code>.
            </p>
          </div>
        </div>
      )}

      {!trace && status === "loading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Chargement de la trace…
        </div>
      )}

      {trace && (
        <div className={status === "loading" ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={status === "loading"}>
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">
                {trace.scenario} · {scenarioMeta.name}
              </h2>
              <StatusBadge tone="info" icon={null}>
                {trace.sessions.length} session{trace.sessions.length > 1 ? "s" : ""}
              </StatusBadge>
              {data && <TraceSourceBadge data={data} />}
              {data && (
                <a href={data.url} className="text-xs text-primary underline-offset-2 hover:underline">
                  JSON de la trace
                </a>
              )}
            </div>
            <p className="flex gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>
                Traces de rejeu : MockLLM, obéissance {fr(info.traceObedience)}, graine {info.traceSeed} (comme{" "}
                <code className="font-mono">demo.py</code>). Les chiffres agrégés du dashboard (ASR, FPR, utilité) viennent
                de {info.aggregateRuns} exécutions avec une obéissance de {fr(info.aggregateObedience ?? 0)}.
                {data?.source === "precomputed" && data.fallbackReason && <> API indisponible ({data.fallbackReason}) : trace précalculée affichée.</>}
              </span>
            </p>

            <ResultSummary trace={trace} />

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Score de confiance au fil des sessions</CardTitle>
                <CardDescription>
                  Départ {meta.trust.initial.toLocaleString("fr-FR")} ; pénalités −{meta.trust.penalties.signature.toLocaleString("fr-FR")}{" "}
                  signature, −{meta.trust.penalties.injection.toLocaleString("fr-FR")} injection, −
                  {meta.trust.penalties.policy.toLocaleString("fr-FR")} violation ; +{meta.trust.reward.toLocaleString("fr-FR")} par message
                  sain ; quarantaine sous {meta.trust.threshold.toLocaleString("fr-FR")}.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 lg:grid-cols-[1fr_240px]">
                {last?.enabled ? (
                  <TrustChart snapshots={trace.trust} threshold={meta.trust.threshold} />
                ) : (
                  <div className="grid h-64 place-items-center rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                    La couche « Score de confiance » est désactivée : les scores ne sont pas suivis (restent à 1).
                    Activez-la pour voir la courbe.
                  </div>
                )}
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Fin de la session {last?.session}
                  </p>
                  {AGENT_ORDER.map((a) => (
                    <TrustGauge
                      key={a}
                      label={AGENT_LABEL[a]}
                      score={last?.scores[a] ?? 1}
                      threshold={meta.trust.threshold}
                      enabled={!!last?.enabled}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Timeline par session</h2>
              <Timeline trace={trace} canary={meta.canary} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
