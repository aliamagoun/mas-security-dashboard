import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertsView } from "@/components/alerts/alerts-view";
import { PageHeader } from "@/components/layout/page-header";
import { getMeta } from "@/lib/data/server";

export const metadata: Metadata = { title: "Journal des alertes" };

export default async function AlertsPage() {
  const meta = await getMeta();
  return (
    <>
      <PageHeader
        eyebrow="Alertes"
        title="Journal des alertes"
        description="Toutes les alertes levées par les couches de défense : traces de rejeu MockLLM (toutes les combinaisons de couches) et exemples de run_eval.py (MockLLM, Llama 3, pire cas). Cliquez sur une alerte pour rejouer le scénario avec les mêmes couches."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <AlertsView meta={meta} />
      </Suspense>
    </>
  );
}
