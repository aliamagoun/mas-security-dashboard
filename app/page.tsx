import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

// Page provisoire : la vue d'ensemble est construite à l'étape 4.
export default function HomePage() {
  return (
    <PageHeader
      eyebrow="Vue d'ensemble"
      title="Détection d'attaques dans les systèmes multi-agents IA"
      description="Tableau de bord en cours de construction. Le rejeu des scénarios est déjà disponible."
      actions={
        <Button asChild>
          <Link href="/replay">Ouvrir le rejeu</Link>
        </Button>
      }
    />
  );
}
