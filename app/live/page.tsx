import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { LiveView } from "@/components/live/live-view";
import { getMeta } from "@/lib/data/server";

export const metadata: Metadata = { title: "Graphe des agents en direct" };

export default async function LivePage() {
  const meta = await getMeta();
  return (
    <>
      <PageHeader
        eyebrow="Graphe en direct"
        title="Propagation dans la chaîne d'agents"
        description={
          <>
            Chaque message, appel d&apos;outil et écriture en mémoire de la trace est rejoué le long des arêtes. Les
            particules rouges portent le jeton canari <code className="font-mono">{meta.canary}</code> ; une croix
            indique un blocage, avec la couche qui l&apos;a décidé. La jauge de chaque agent suit son score de confiance.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
        <LiveView meta={meta} />
      </Suspense>
    </>
  );
}
