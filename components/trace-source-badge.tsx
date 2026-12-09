import { Database, Zap } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import type { LoadedTrace } from "@/lib/data/traces";

/** Indique si la trace vient de l'API Python (live) ou d'un fichier précalculé. */
export function TraceSourceBadge({ data }: { data: LoadedTrace }) {
  return data.source === "api" ? (
    <StatusBadge tone="info" icon={Zap} title="Scénario exécuté à l'instant par api/simulate.py (MockLLM)">
      Exécution live (API)
    </StatusBadge>
  ) : (
    <StatusBadge
      tone="neutral"
      icon={Database}
      title={`API indisponible, repli sur public/data/traces. ${data.fallbackReason ?? ""}`}
    >
      Trace précalculée
    </StatusBadge>
  );
}
