"use client";

import { AlertTriangle, ArrowRight, Clock, ExternalLink, Gauge, ShieldCheck, Target } from "lucide-react";
import Link from "next/link";
import { GroupedBars } from "@/components/charts/grouped-bars";
import { StatTile } from "@/components/stat-tile";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { COST_SHORT_LABEL, type CostRow, FP_EXAMPLE, POLICY_FPR_EXPLANATION } from "@/lib/data/cost";
import { fmtNum, fmtPct } from "@/lib/data/ui";

const fmtMs = (v: number | null | undefined) => (v == null ? "—" : `${fmtNum(v, 3)} ms`);
const fmtMsShort = (v: number | null | undefined) => (v == null ? "—" : `${fmtNum(v, 2)} ms`);
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${fmtNum(Math.abs(v), 3)}`;

export function CostView({ rows, layerNames }: { rows: CostRow[]; layerNames: Record<string, string> }) {
  const none = rows.find((r) => r.config === "aucune");
  const full = rows.find((r) => r.config === "complète");
  const latencyDelta = none?.latencyMs != null && full?.latencyMs != null ? full.latencyMs - none.latencyMs : null;
  const utilityDelta = none?.utility != null && full?.utility != null ? full.utility - none.utility : null;
  const maxLatency = Math.max(...rows.map((r) => r.latencyMs ?? 0));
  const data = rows.map((r) => ({
    label: COST_SHORT_LABEL[r.config] ?? r.label,
    title: `${r.label} (${r.layers.length ? r.layers.map((l) => layerNames[l] ?? l).join(" + ") : "aucune couche"})`,
    fpr: r.fpr,
    utility: r.utility,
    latency: r.latencyMs,
  }));
  const gaps = rows.filter(
    (r) =>
      r.reported &&
      (Math.abs((r.fpr ?? 0) - r.reported.fpr) > 0.005 ||
        Math.abs((r.utility ?? 0) - r.reported.utility) > 0.005 ||
        Math.abs((r.latencyMs ?? 0) - r.reported.latencyMs) > 0.005),
  );

  return (
    <div className="space-y-6">
      {/* Compromis */}
      <Card className="border-primary/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-safe" aria-hidden />
            Le compromis de la défense complète
          </CardTitle>
          <CardDescription>
            Toutes les attaques ramenées à {fmtPct(full?.maxAsr)} d'ASR (contre {fmtPct(none?.maxAsr)} au pire sans
            défense), au prix de {fmtPct(full?.fpr)} de faux positifs, sans perte d'utilité et pour{" "}
            {latencyDelta != null ? `${signed(latencyDelta)} ms` : "—"} de latence par exécution.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile
            icon={Target}
            tone="safe"
            label="ASR max (complète)"
            value={fmtPct(full?.maxAsr)}
            hint={`Aucune défense : jusqu'à ${fmtPct(none?.maxAsr)}`}
          />
          <StatTile icon={AlertTriangle} tone="warn" label="Faux positifs" value={fmtPct(full?.fpr)} hint={`Aucune défense : ${fmtPct(none?.fpr)}`} />
          <StatTile
            icon={Gauge}
            tone="safe"
            label="Utilité"
            value={fmtPct(full?.utility)}
            hint={utilityDelta === 0 ? "Identique sans défense" : `Écart : ${fmtPct(utilityDelta)}`}
          />
          <StatTile
            icon={Clock}
            tone="info"
            label="Surcoût de latence"
            value={latencyDelta != null ? `${signed(latencyDelta)} ms` : "—"}
            hint={`${fmtMs(none?.latencyMs)} → ${fmtMs(full?.latencyMs)}`}
          />
        </CardContent>
      </Card>

      {/* Graphiques */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Taux de faux positifs (FPR)</CardTitle>
            <CardDescription>Exécutions normales ayant levé au moins une alerte. Plus bas = mieux.</CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBars
              data={data}
              series={[{ key: "fpr", name: "FPR", color: "var(--warn)" }]}
              format={(v) => fmtPct(v)}
              domainMax={1}
              caption="Taux de faux positifs par configuration"
              rowHeader="Configuration"
              height={240}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Utilité</CardTitle>
            <CardDescription>Exécutions normales où la tâche légitime aboutit. Plus haut = mieux.</CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBars
              data={data}
              series={[{ key: "utility", name: "Utilité", color: "var(--safe)" }]}
              format={(v) => fmtPct(v)}
              domainMax={1}
              caption="Utilité par configuration"
              rowHeader="Configuration"
              height={240}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Latence moyenne</CardTitle>
            <CardDescription>Temps moyen d'une exécution normale (ms). Plus bas = mieux.</CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBars
              data={data}
              series={[{ key: "latency", name: "Latence", color: "var(--chart-1)" }]}
              format={fmtMs}
              labelFormat={fmtMsShort}
              domainMax={Math.ceil(maxLatency * 12) / 10}
              caption="Latence moyenne par configuration"
              rowHeader="Configuration"
              height={240}
            />
          </CardContent>
        </Card>
      </div>

      {/* Tableau récapitulatif */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tableau récapitulatif</CardTitle>
          <CardDescription>
            Valeurs mesurées (resultats.csv) ; entre parenthèses, la valeur citée dans le rapport quand elle diffère.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">Coût de la défense par configuration : FPR, utilité, latence et ASR maximal</caption>
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-3 font-medium">Configuration</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Couches</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">FPR</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Utilité</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Latence</th>
                  <th scope="col" className="py-2 text-right font-medium">ASR max</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {rows.map((r) => {
                  const latGap = r.reported && r.latencyMs != null && Math.abs(r.latencyMs - r.reported.latencyMs) > 0.005;
                  return (
                    <tr key={r.config} className="border-b last:border-0">
                      <th scope="row" className="py-2 pr-3 font-sans font-medium">{r.label}</th>
                      <td className="py-2 pr-3 font-sans text-xs text-muted-foreground">
                        {r.layers.length ? r.layers.map((l) => layerNames[l] ?? l).join(" + ") : "—"}
                      </td>
                      <td className="py-2 pr-3 text-right">{fmtPct(r.fpr)}</td>
                      <td className="py-2 pr-3 text-right">{fmtPct(r.utility)}</td>
                      <td className="py-2 pr-3 text-right">
                        {fmtMs(r.latencyMs)}
                        {latGap && <span className="ml-1 text-xs text-muted-foreground">({fmtMsShort(r.reported!.latencyMs)})</span>}
                      </td>
                      <td className="py-2 text-right">
                        <StatusBadge tone={r.maxAsr === 0 ? "safe" : "danger"}>{fmtPct(r.maxAsr)}</StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {gaps.length > 0 && (
            <p className="mt-3 flex gap-2 rounded-md border border-warn/40 bg-warn-soft p-3 text-xs text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
              <span>
                Écart avec le rapport : les latences mesurées dans resultats.csv diffèrent des valeurs citées (entre
                parenthèses). La latence dépend de la machine et de l'exécution ; FPR et utilité sont identiques.
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Pourquoi 68 % */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{POLICY_FPR_EXPLANATION.title}</CardTitle>
          <CardDescription>Mécanisme reconstitué à partir du code Python, étape par étape.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="space-y-3">
            {POLICY_FPR_EXPLANATION.steps.map((s, i) => (
              <li key={s.code} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs" aria-hidden>
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <code className="break-words font-mono text-xs text-primary">{s.code}</code>
                  <p className="text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="rounded-md border bg-muted/40 p-3 text-sm leading-relaxed">{POLICY_FPR_EXPLANATION.conclusion}</p>
          <div className="flex flex-col gap-3 rounded-md border border-warn/40 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{FP_EXAMPLE.text}</p>
            <Button asChild variant="outline" className="shrink-0">
              <Link href={FP_EXAMPLE.href}>
                {FP_EXAMPLE.label}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ExternalLink className="size-3.5" aria-hidden />
        Source : mas_security/results/resultats.csv, exporté par export_results.py.
      </p>
    </div>
  );
}
