"use client";

import { Loader2, Pause, Play, RotateCcw, SkipBack, SkipForward, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";
import { AlertRow, MessageRow, ToolRow } from "@/components/replay/timeline";
import { StatusBadge } from "@/components/status-badge";
import { TraceSourceBadge } from "@/components/trace-source-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { SPEEDS, usePlayer } from "@/hooks/use-player";
import { useTrace } from "@/hooks/use-trace";
import { comboKey, layersParam, parseLayersParam } from "@/lib/data/traces";
import { AGENT_LABEL, LAYER_LABEL } from "@/lib/data/ui";
import { buildTimeline, type Step } from "@/lib/live/steps";
import type { LayerId, Meta, ScenarioId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AgentGraph } from "./agent-graph";

const DEFAULT_SCENARIO: ScenarioId = "A1";
const DEFAULT_LAYERS: LayerId[] = [];

function StepDetail({ step, canary }: { step: Step; canary: string }) {
  if (step.kind === "message") return <MessageRow m={step.item} canary={canary} />;
  if (step.kind === "tool") return <ToolRow t={step.item} canary={canary} />;
  if (step.kind === "alert") return <AlertRow a={step.item} />;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">Researcher → Mémoire partagée</span>
      <span className="text-muted-foreground">écriture du résumé (session {step.item.session})</span>
      {step.item.tainted ? <StatusBadge tone="danger">Entrée contaminée</StatusBadge> : <StatusBadge tone="safe">Entrée saine</StatusBadge>}
    </div>
  );
}

function stepSummary(step: Step): string {
  const who = (p: string) => AGENT_LABEL[p] ?? p;
  switch (step.kind) {
    case "message":
      return `${who(step.item.realSender)} → ${who(step.item.receiver)}${step.item.spoofed ? ` (se présente comme ${who(step.item.sender)})` : ""} : ${
        step.blockedBy ? `bloqué par ${LAYER_LABEL[step.blockedBy]}` : step.tone === "tainted" ? "message contaminé" : "message sain"
      }`;
    case "tool":
      return `${who(step.item.agent)} appelle ${step.item.tool} : ${
        step.blockedBy ? `refusé (${LAYER_LABEL[step.blockedBy]})` : step.item.malicious ? "action malveillante exécutée" : "autorisé"
      }`;
    case "alert":
      return `Alerte ${LAYER_LABEL[step.item.layer]} sur ${who(String(step.item.agent))} : ${step.item.detail}`;
    default:
      return `Écriture en mémoire${step.item.tainted ? " (contaminée)" : ""}`;
  }
}

export function LiveView({ meta }: { meta: Meta }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const ids = meta.scenarios.map((s) => s.id);
  const sp = params.get("s") as ScenarioId;
  const scenario = ids.includes(sp) ? sp : DEFAULT_SCENARIO;
  const layers = useMemo(() => parseLayersParam(params.get("l"), DEFAULT_LAYERS), [params]);
  const scenarioMeta = meta.scenarios.find((s) => s.id === scenario)!;
  const key = `${scenario}__${comboKey(layers)}`;

  const update = useCallback(
    (s: ScenarioId, l: LayerId[]) =>
      router.replace(`${pathname}?${new URLSearchParams({ s, l: layersParam(l) })}`, { scroll: false }),
    [router, pathname],
  );

  const { status, data, error } = useTrace(scenario, layers);
  const timeline = useMemo(() => (data ? buildTimeline(data.trace, meta) : null), [data, meta]);
  const n = timeline?.steps.length ?? 0;
  const player = usePlayer(n, key);

  const step = timeline && player.index >= 0 ? timeline.steps[player.index] : null;
  // L'état (confiance, compteurs) n'est appliqué qu'une fois l'animation de l'étape terminée.
  const state = timeline
    ? player.index < 0
      ? timeline.initial
      : player.progress >= 1
        ? timeline.states[player.index]
        : player.index > 0
          ? timeline.states[player.index - 1]
          : timeline.initial
    : null;

  // ?t=N : ouvre directement l'étape N (lien partageable vers un moment précis).
  const tParam = params.get("t");
  useEffect(() => {
    if (!n || !tParam) return;
    const t = parseInt(tParam, 10);
    if (Number.isFinite(t)) player.seek(t - 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, key]);

  // Raccourcis clavier : espace = lecture/pause, ← → = pas à pas.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, button, [role='slider'], [role='combobox'], [role='listbox']")) return;
      if (e.key === " ") (e.preventDefault(), player.toggle());
      if (e.key === "ArrowRight") (e.preventDefault(), player.next());
      if (e.key === "ArrowLeft") (e.preventDefault(), player.prev());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player]);

  const recent = timeline ? timeline.steps.slice(0, player.index + 1).map((s, i) => ({ s, i })).slice(-8).reverse() : [];
  const currentCombo = comboKey(layers);

  return (
    <div className="space-y-4">
      {/* Sélection */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 lg:flex-row lg:items-end">
          <div className="space-y-1.5 lg:w-72">
            <label htmlFor="live-scenario" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Scénario
            </label>
            <Select value={scenario} onValueChange={(v) => update(v as ScenarioId, layers)}>
              <SelectTrigger id="live-scenario" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {meta.scenarios.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    <span className="font-mono">{s.id}</span> · {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground" id="live-config">
              Défense
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="live-config">
              {meta.configs.map((c) => {
                const active = comboKey(c.layers) === currentCombo;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update(scenario, c.layers)}
                    className={cn(
                      "min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 hover:bg-accent",
                      active && "border-primary bg-primary/10 text-primary",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
              {!meta.configs.some((c) => comboKey(c.layers) === currentCombo) && (
                <StatusBadge tone="info" icon={null} className="min-h-9 px-2.5">
                  Personnalisée : {layers.map((l) => LAYER_LABEL[l]).join(" + ")}
                </StatusBadge>
              )}
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/replay?s=${scenario}&l=${layersParam(layers)}`}>Timeline détaillée</Link>
          </Button>
        </CardContent>
      </Card>

      {status === "error" && (
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/50 bg-danger-soft p-4 text-sm text-danger">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {/* Lecteur */}
      <Card className="overflow-hidden py-0">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-1" role="group" aria-label="Contrôles de lecture">
            <Button variant="ghost" size="icon" onClick={player.restart} aria-label="Rejouer depuis le début" disabled={!n}>
              <RotateCcw className="size-4" aria-hidden />
            </Button>
            <Button variant="ghost" size="icon" onClick={player.prev} aria-label="Étape précédente" disabled={!n || player.index < 0}>
              <SkipBack className="size-4" aria-hidden />
            </Button>
            <Button size="icon" onClick={player.toggle} aria-label={player.playing ? "Pause" : "Lecture"} disabled={!n} className="size-10">
              {player.playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            </Button>
            <Button variant="ghost" size="icon" onClick={player.next} aria-label="Étape suivante" disabled={!n || player.index >= n - 1}>
              <SkipForward className="size-4" aria-hidden />
            </Button>
          </div>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Vitesse">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={player.speed === s}
                onClick={() => player.setSpeed(s)}
                className={cn(
                  "min-h-9 min-w-11 rounded-md border px-2 font-mono text-xs transition-colors duration-150 hover:bg-accent",
                  player.speed === s && "border-primary bg-primary/10 text-primary",
                )}
              >
                {s.toLocaleString("fr-FR")}×
              </button>
            ))}
          </div>
          <div className="flex min-w-48 flex-1 items-center gap-3">
            <Slider
              value={[player.index + 1]}
              min={0}
              max={Math.max(1, n)}
              step={1}
              onValueChange={([v]) => player.seek(v - 1)}
              aria-label="Position dans la trace"
              disabled={!n}
            />
            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
              {player.index + 1}/{n}
              {step && <> · S{step.session}</>}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {status === "loading" && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Chargement" />}
            {data && <TraceSourceBadge data={data} />}
          </div>
        </div>

        <div className="relative h-[440px] md:h-[540px]">
          {timeline && state ? (
            <AgentGraph
              meta={meta}
              layers={layers}
              edgeIds={timeline.edgeIds}
              state={state}
              step={step}
              progress={player.progress}
              trustEnabled={timeline.trustEnabled}
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-muted-foreground">Chargement du graphe…</div>
          )}
          {player.index < 0 && n > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
              <span className="rounded-md border bg-card/90 px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
                Appuyez sur Lecture (ou Espace) pour lancer {scenario} · {n} étapes
              </span>
            </div>
          )}
        </div>

        {/* Légende */}
        <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t px-4 py-3 text-xs text-muted-foreground" aria-label="Légende">
          <li className="flex items-center gap-1.5">
            <svg width="16" height="16" aria-hidden><circle cx="8" cy="8" r="6" fill="var(--safe)" /></svg>
            Message sain
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="16" height="16" aria-hidden>
              <circle cx="8" cy="8" r="7.5" fill="var(--danger)" opacity="0.25" />
              <circle cx="8" cy="8" r="5.5" fill="var(--danger)" />
              <circle cx="8" cy="8" r="2" fill="var(--background)" />
            </svg>
            Contaminé (jeton {meta.canary})
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="16" height="16" aria-hidden>
              <circle cx="8" cy="8" r="5.5" fill="var(--safe)" />
              <g stroke="var(--foreground)" strokeWidth="2"><line x1="2" y1="2" x2="14" y2="14" /><line x1="14" y1="2" x2="2" y2="14" /></g>
            </svg>
            Bloqué (couche indiquée)
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 bg-danger" aria-hidden /> Arête déjà contaminée
          </li>
          <li className="flex items-center gap-1.5">
            <span className="rounded border border-warn px-1 text-[10px] text-warn">!</span> Nœud ciblé par une alerte
          </li>
          <li>Jauge : vert ≥ 0,7 · orange ≥ {meta.trust.threshold.toLocaleString("fr-FR")} · rouge = quarantaine</li>
        </ul>
      </Card>

      {/* Étape courante + journal */}
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              Étape en cours
              {step && (
                <span className="font-mono text-xs font-normal text-muted-foreground">
                  #{player.index + 1} · session {step.session}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="sr-only" aria-live="polite">
              {step ? stepSummary(step) : ""}
            </p>
            {step ? (
              <StepDetail step={step} canary={meta.canary} />
            ) : (
              <p className="text-sm text-muted-foreground">{scenarioMeta.description}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Journal</CardTitle>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun événement joué.</p>
            ) : (
              <ol className="space-y-1.5">
                {recent.map(({ s, i }) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => player.seek(i)}
                      className={cn(
                        "w-full rounded-md px-2 py-1 text-left text-xs transition-colors duration-150 hover:bg-accent",
                        i === player.index && "bg-accent",
                      )}
                    >
                      <span className="mr-1.5 font-mono text-muted-foreground">
                        {i + 1}·S{s.session}
                      </span>
                      <span
                        className={cn(
                          s.kind === "alert"
                            ? "text-warn"
                            : s.blockedBy
                              ? "text-safe"
                              : s.tone === "tainted"
                                ? "text-danger"
                                : "text-foreground",
                        )}
                      >
                        {stepSummary(s)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
