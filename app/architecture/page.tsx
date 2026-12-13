import type { Metadata } from "next";
import { Suspense } from "react";
import { ArchitectureView } from "@/components/architecture/architecture-view";
import { PageHeader } from "@/components/layout/page-header";
import { ARCHITECTURE_INTRO, blockedAlone, blockedFull } from "@/lib/data/architecture";
import { getMeta, getTraceIndex } from "@/lib/data/server";
import { comboKey, LAYER_ORDER } from "@/lib/data/traces";
import type { LayerId, ScenarioId } from "@/lib/types";

export const metadata: Metadata = { title: "Architecture" };

export default async function ArchitecturePage() {
  const [meta, index] = await Promise.all([getMeta(), getTraceIndex()]);
  const blocked = Object.fromEntries(LAYER_ORDER.map((l) => [l, blockedAlone(index.traces, l)])) as Record<LayerId, ScenarioId[]>;
  const full = blockedFull(index.traces, comboKey(LAYER_ORDER));
  return (
    <>
      <PageHeader eyebrow="Architecture" title="Architecture et points de contrôle" description={ARCHITECTURE_INTRO} />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <ArchitectureView meta={meta} blocked={blocked} blockedFull={full} traceObedience={index.obedience} />
      </Suspense>
    </>
  );
}
