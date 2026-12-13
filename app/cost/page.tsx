import type { Metadata } from "next";
import { CostView } from "@/components/cost/cost-view";
import { PageHeader } from "@/components/layout/page-header";
import { costRows } from "@/lib/data/cost";
import { getEngineResults, getMeta } from "@/lib/data/server";

export const metadata: Metadata = { title: "Coût de la défense" };

export default async function CostPage() {
  const [meta, mock] = await Promise.all([getMeta(), getEngineResults("mock")]);
  const labels = Object.fromEntries(meta.configs.map((c) => [c.id, { label: c.label, layers: c.layers }]));
  const rows = costRows(mock, labels);
  return (
    <>
      <PageHeader
        eyebrow="Coût"
        title="Ce que coûte la défense"
        description={`Exécutions normales (B0) : faux positifs, utilité et latence par configuration. ${mock.label}, ${mock.runs} exécutions, obéissance ${String(mock.obedience).replace(".", ",")}. Chiffres lus dans public/data/results/mock.json.`}
      />
      <CostView rows={rows} layerNames={Object.fromEntries(meta.layers.map((l) => [l.id, l.short]))} />
    </>
  );
}
