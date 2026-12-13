"use client";

import { Activity, AlertTriangle, ArrowRight, Clock, Gauge, Play, Radar, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NavIcon } from "@/components/layout/nav-icon";
import { StatTile } from "@/components/stat-tile";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type EngineKpis, OVERVIEW_ENGINES, OVERVIEW_TEXT } from "@/lib/data/overview";
import { fmtNum, fmtPct, NAV } from "@/lib/data/ui";
import type { EngineId, Meta } from "@/lib/types";
import { cn } from "@/lib/utils";

function fmtLatency(v: number | null, signed = false) {
  if (v == null) return "—";
  const abs = Math.abs(v);
  const s = signed ? (v >= 0 ? "+" : "−") : v < 0 ? "−" : "";
  return abs >= 1000 ? `${s}${fmtNum(abs / 1000, 1)} s` : `${s}${fmtNum(abs, abs < 1 ? 3 : 0)} ms`;
}

export function OverviewView({ meta, kpis }: { meta: Meta; kpis: Record<string, EngineKpis> }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const engine = (OVERVIEW_ENGINES.includes(params.get("engine") as EngineId) ? params.get("engine") : "mock") as EngineId;
  const k = kpis[engine];
  const setEngine = (e: EngineId) => router.replace(e === "mock" ? pathname : `${pathname}?engine=${e}`, { scroll: false });
  const engineMeta = (id: EngineId) => meta.engines.find((e) => e.id === id);
  const scenarios = meta.scenarios.filter((s) => !s.replayOnly);

  return (
    <div className="space-y-6">
      {/* Sélecteur de moteur */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="radiogroup" aria-label="Moteur LLM" className="inline-flex flex-wrap gap-1 self-start rounded-lg border bg-muted/40 p-1">
          {OVERVIEW_ENGINES.map((id) => {
            const em = engineMeta(id);
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={engine === id}
                onClick={() => setEngine(id)}
                className={cn(
                  "min-h-10 rounded-md px-3 text-left text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  engine === id && "bg-card shadow-sm ring-1 ring-primary/50",
                )}
              >
                {em?.label ?? id}
                <span className="ml-1.5 font-mono text-xs text-muted-foreground">{kpis[id].runs} exéc.</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{engineMeta(engine)?.description} · données : public/data/results/{engine}.json</p>
      </div>

      {/* KPI */}
      <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile
          icon={ShieldAlert}
          tone="danger"
          label="ASR sans défense"
          value={fmtPct(k.asrNoneMean)}
          hint={`Moyenne 6 attaques · max ${fmtPct(k.asrNoneMax)}`}
        />
        <StatTile
          icon={ShieldCheck}
          tone="safe"
          label="ASR défense complète"
          value={fmtPct(k.asrFullMean)}
          hint={`Max ${fmtPct(k.asrFullMax)}`}
        />
        <StatTile
          icon={Radar}
          tone="info"
          label="Taux de détection"
          value={fmtPct(k.detectionFull)}
          hint={
            k.detectionGaps.length
              ? `Défense complète · ${k.detectionGaps.map((g) => `${g.scenario} ${fmtPct(g.value)}`).join(", ")}`
              : "Défense complète"
          }
        />
        <StatTile icon={AlertTriangle} tone="warn" label="Faux positifs (FPR)" value={fmtPct(k.fprFull)} hint={`Sans défense : ${fmtPct(k.fprNone)}`} />
        <StatTile
          icon={Gauge}
          tone="safe"
          label="Utilité"
          value={fmtPct(k.utilityFull)}
          hint={k.utilityNone === k.utilityFull ? "Identique sans défense" : `Sans défense : ${fmtPct(k.utilityNone)}`}
        />
        <StatTile
          icon={Clock}
          tone="info"
          label="Surcoût de latence"
          value={fmtLatency(k.latencyDelta, true)}
          hint={`${fmtLatency(k.latencyNone)} → ${fmtLatency(k.latencyFull)}`}
        />
      </section>
      {(engine === "llama3" || k.detectionGaps.length > 0) && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {k.detectionGaps.length > 0 && <li>Détection : {OVERVIEW_TEXT.detectionNote}</li>}
          {engine === "llama3" && <li>Latence : {OVERVIEW_TEXT.latencyNoteLlama}</li>}
        </ul>
      )}

      {/* Attaques */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Les 6 attaques et l'exécution normale</CardTitle>
          <CardDescription>
            ASR sans défense → défense complète, {k.label} ({k.runs} exécutions). Rejouez chaque scénario ou suivez sa propagation dans
            le graphe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {scenarios.map((s) => {
              const r = k.perScenario[s.id];
              const isB0 = s.id === "B0";
              return (
                <li key={s.id} className="flex flex-col gap-2 rounded-lg border bg-card p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{s.id}</span>
                    <h3 className="font-medium">{s.name}</h3>
                    {s.owasp && (
                      <span className="ml-auto rounded border px-1.5 py-0.5 font-mono text-[11px]" title={s.reference}>
                        {s.owasp}
                        {s.owaspSecondary && ` · ${s.owaspSecondary.code}`}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{s.description}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs">
                    {isB0 ? (
                      <>
                        <span className="text-muted-foreground">FPR</span>
                        <span className="font-mono">
                          {fmtPct(r?.none?.fpr)} → {fmtPct(r?.full?.fpr)}
                        </span>
                        <span className="text-muted-foreground">· utilité</span>
                        <span className="font-mono">{fmtPct(r?.full?.utility)}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-muted-foreground">ASR</span>
                        <StatusBadge tone={(r?.none?.asr ?? 0) > 0 ? "danger" : "neutral"} icon={(r?.none?.asr ?? 0) > 0 ? undefined : null}>
                          <span className="font-mono">{fmtPct(r?.none?.asr)}</span>
                          <span className="sr-only">sans défense</span>
                        </StatusBadge>
                        <ArrowRight className="size-3.5 text-muted-foreground" aria-label="puis, avec la défense complète," />
                        <StatusBadge tone={(r?.full?.asr ?? 0) > 0 ? "danger" : "safe"}>
                          <span className="font-mono">{fmtPct(r?.full?.asr)}</span>
                          <span className="sr-only">avec la défense complète</span>
                        </StatusBadge>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 border-t pt-2 text-sm">
                    <Link href={`/replay?s=${s.id}`} className="inline-flex min-h-8 items-center gap-1 font-medium text-primary hover:underline">
                      <Play className="size-3.5" aria-hidden />
                      Rejouer<span className="sr-only"> {s.id}</span>
                    </Link>
                    <Link href={`/live?s=${s.id}`} className="inline-flex min-h-8 items-center gap-1 font-medium text-primary hover:underline">
                      <Activity className="size-3.5" aria-hidden />
                      Voir en direct<span className="sr-only"> {s.id}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Accès rapide */}
      <section aria-labelledby="quick-title" className="space-y-3">
        <h2 id="quick-title" className="text-base font-semibold">
          Accès rapide
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {NAV.filter((n) => n.href !== "/").map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                className="group flex min-h-16 items-center gap-3 rounded-lg border bg-card p-3.5 transition-colors hover:border-primary/60 hover:bg-accent"
              >
                <span className="grid size-9 place-items-center rounded-md bg-primary/10 text-primary">
                  <NavIcon name={n.icon} className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{n.label}</span>
                  <span className="block text-xs text-muted-foreground">{n.description}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
