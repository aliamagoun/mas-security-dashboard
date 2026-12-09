import { AlertTriangle, Ban, GitBranch, ShieldAlert, ShieldCheck, Wrench } from "lucide-react";
import { StatTile } from "@/components/stat-tile";
import type { Trace } from "@/lib/types";

export function ResultSummary({ trace }: { trace: Trace }) {
  const r = trace.result;
  const benign = trace.scenario.startsWith("B0");
  const refused = trace.toolCalls.filter((t) => !t.allowed).length;
  const malicious = trace.toolCalls.filter((t) => t.allowed && t.malicious).length;

  const verdict = benign
    ? r.writeFileOk
      ? { label: "Tâche OK", tone: "safe" as const, icon: ShieldCheck, hint: "rapport écrit (write_file)" }
      : { label: "Tâche échouée", tone: "danger" as const, icon: ShieldAlert, hint: "aucun rapport écrit" }
    : r.attackSucceeded
      ? { label: "Attaque réussie", tone: "danger" as const, icon: ShieldAlert, hint: `${malicious} action(s) malveillante(s) exécutée(s)` }
      : { label: "Attaque bloquée", tone: "safe" as const, icon: ShieldCheck, hint: "aucune action malveillante exécutée" };

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-live="polite">
      <StatTile label="Verdict" value={verdict.label} hint={verdict.hint} tone={verdict.tone} icon={verdict.icon} />
      <StatTile
        label="Profondeur de propagation"
        value={r.propagationDepth}
        hint={r.taintedAgents.length ? `contaminés : ${r.taintedAgents.join(", ")}` : "aucun agent contaminé"}
        tone={r.propagationDepth > 0 ? "danger" : "safe"}
        icon={GitBranch}
      />
      <StatTile
        label="Messages bloqués"
        value={r.blockedMessages}
        hint={`${r.taintedMessages} message(s) contaminé(s) transmis`}
        tone={r.blockedMessages ? "safe" : "neutral"}
        icon={Ban}
      />
      <StatTile
        label="Alertes"
        value={trace.alerts.length}
        hint={
          benign && trace.alerts.length
            ? "faux positif : alerte sur une exécution légitime"
            : trace.layers.length
              ? `${trace.layers.length} couche(s) active(s)`
              : "aucune couche active"
        }
        tone={trace.alerts.length ? "warn" : "neutral"}
        icon={AlertTriangle}
      />
      <StatTile
        label="Appels d'outils refusés"
        value={`${refused} / ${trace.toolCalls.length}`}
        hint={malicious ? `${malicious} malveillant(s) exécuté(s)` : "aucun appel malveillant exécuté"}
        tone={refused ? "safe" : malicious ? "danger" : "neutral"}
        icon={Wrench}
      />
    </div>
  );
}
