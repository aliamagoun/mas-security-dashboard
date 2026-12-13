import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { OverviewView } from "@/components/overview/overview-view";
import { engineKpis, OVERVIEW_ENGINES, OVERVIEW_TEXT } from "@/lib/data/overview";
import { getEngineResults, getMeta } from "@/lib/data/server";

export default async function HomePage() {
  const meta = await getMeta();
  const results = await Promise.all(OVERVIEW_ENGINES.map(getEngineResults));
  const kpis = Object.fromEntries(results.map((r) => [r.engine, engineKpis(r)]));
  return (
    <>
      <PageHeader
        eyebrow="Vue d'ensemble"
        title="Détection d'attaques dans les systèmes multi-agents IA"
        description={OVERVIEW_TEXT.intro}
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <OverviewView meta={meta} kpis={kpis} />
      </Suspense>
    </>
  );
}
