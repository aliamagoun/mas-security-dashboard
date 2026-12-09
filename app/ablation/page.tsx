import type { Metadata } from "next";
import { Suspense } from "react";
import { AblationView } from "@/components/ablation/ablation-view";
import { PageHeader } from "@/components/layout/page-header";
import { getAllEngineResults, getMeta } from "@/lib/data/server";

export const metadata: Metadata = { title: "Étude d'ablation" };

export default async function AblationPage() {
  const [meta, engines] = await Promise.all([getMeta(), getAllEngineResults()]);
  return (
    <>
      <PageHeader
        eyebrow="Ablation"
        title="Quelle couche arrête quelle attaque ?"
        description={`Chaque attaque est rejouée avec ${meta.configs.length} configurations de défense (aucune, une couche seule, détecteur + politique, défense complète). Les chiffres viennent de run_eval.py, exportés par export_results.py.`}
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <AblationView meta={meta} engines={engines} />
      </Suspense>
    </>
  );
}
