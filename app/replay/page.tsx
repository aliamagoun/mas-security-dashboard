import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ReplayView } from "@/components/replay/replay-view";
import { getEngineResults, getMeta, getTraceIndex } from "@/lib/data/server";

export const metadata: Metadata = { title: "Rejeu d'un scénario" };

export default async function ReplayPage() {
  const [meta, index, mock] = await Promise.all([getMeta(), getTraceIndex(), getEngineResults("mock")]);
  const info = {
    traceObedience: index.obedience,
    traceSeed: index.seed,
    aggregateRuns: mock.runs,
    aggregateObedience: mock.obedience,
  };
  const nTraces = index.traces.length;
  return (
    <>
      <PageHeader
        eyebrow="Rejeu"
        title="Rejeu d'un scénario"
        description={
          <>
            Choisissez un scénario (B0, B0-FP, A1…A6) et activez les couches de défense. Le scénario est exécuté par
            le code Python de <code className="font-mono">mas_security</code> via l&apos;API ; si elle ne répond pas,
            l&apos;une des {nTraces} traces précalculées ({meta.scenarios.length} scénarios × 32 combinaisons) est
            affichée.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <ReplayView meta={meta} info={info} />
      </Suspense>
    </>
  );
}
