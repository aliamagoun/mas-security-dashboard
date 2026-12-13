"use client";

import {
  ArrowDown,
  ArrowRight,
  Database,
  FileText,
  Fingerprint,
  Gauge,
  KeyRound,
  Play,
  ScanSearch,
  ShieldCheck,
  User,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CANARY_TEXT, LAYER_DETAILS, OWASP } from "@/lib/data/architecture";
import { LAYER_ORDER, layersParam } from "@/lib/data/traces";
import { AGENT_LABEL, fmtNum } from "@/lib/data/ui";
import type { AgentMeta, LayerId, Meta, ScenarioId } from "@/lib/types";
import { cn } from "@/lib/utils";

const LAYER_ICON: Record<LayerId, LucideIcon> = {
  hmac: KeyRound,
  detector: ScanSearch,
  policy: ShieldCheck,
  trust: Gauge,
  memory: Fingerprint,
};

/* ------------------------------------------------------------ puce de couche */
function LayerChip({
  layer,
  label,
  selected,
  onSelect,
  className,
  context,
}: {
  layer: LayerId;
  label: string;
  selected: boolean;
  onSelect: (l: LayerId, el: HTMLElement) => void;
  className?: string;
  /** Contexte lu par les lecteurs d'écran (ex. « entre Orchestrator et Researcher »). */
  context?: string;
}) {
  const Icon = LAYER_ICON[layer];
  const n = LAYER_ORDER.indexOf(layer) + 1;
  return (
    <button
      type="button"
      onClick={(e) => onSelect(layer, e.currentTarget)}
      aria-pressed={selected}
      aria-label={`Point de contrôle ${n} : ${label}${context ? `, ${context}` : ""}`}
      className={cn(
        "inline-flex min-h-7 items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary transition-colors",
        "hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
        selected && "bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      <span className="font-mono">{n}</span>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </button>
  );
}

/* ---------------------------------------------------------------- flèches */
function Connector({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-row items-center justify-center gap-2 py-1 lg:w-20 lg:flex-col lg:py-0">
      <ArrowDown className="size-4 text-muted-foreground lg:hidden" aria-hidden />
      <ArrowRight className="hidden size-4 text-muted-foreground lg:block" aria-hidden />
      {children}
    </div>
  );
}

function AgentNode({
  agent,
  chip,
  extra,
}: {
  agent: AgentMeta;
  chip: (l: LayerId, ctx: string) => React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-lg border bg-card p-3">
      <h3 className="truncate font-semibold">{agent.name}</h3>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Droits : </span>
        {agent.tools.length ? <span className="font-mono">{agent.tools.join(", ")}</span> : "aucun outil"}
      </p>
      {extra}
      <div className="mt-auto flex flex-wrap gap-1">
        {chip("detector", `à l'entrée de ${agent.name}`)}
        {chip("trust", `sur ${agent.name}`)}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- panneau */
function LayerPanel({
  layer,
  meta,
  blocked,
  blockedFull,
  traceObedience,
  onClose,
  headingRef,
}: {
  layer: LayerId;
  meta: Meta;
  blocked: ScenarioId[];
  blockedFull: ScenarioId[];
  traceObedience: number;
  onClose: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const lm = meta.layers.find((l) => l.id === layer)!;
  const d = LAYER_DETAILS[layer];
  const Icon = LAYER_ICON[layer];
  const n = LAYER_ORDER.indexOf(layer) + 1;
  const scen = (id: string) => meta.scenarios.find((s) => s.id === id);
  const replayHref = `/replay?${new URLSearchParams({ s: d.replayScenario, l: layersParam([layer]) })}`;
  const attacks = meta.scenarios.filter((s) => !s.id.startsWith("B0"));

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="layer-panel-title"
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl border-t bg-popover p-5 text-popover-foreground shadow-2xl",
        "md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:border-l md:border-t-0",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Point de contrôle {n} / 5</p>
          <h2 id="layer-panel-title" ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
            <Icon className="size-5 text-primary" aria-hidden />
            {lm.name}
          </h2>
          <p className="text-xs text-muted-foreground">{lm.checkpoint}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le panneau"
          className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="mt-4 space-y-5 text-sm">
        <section className="space-y-1">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Rôle</h3>
          <p>{d.role}</p>
          <p className="text-muted-foreground">{d.where}</p>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Ce qu'elle vérifie</h3>
          <ul className="list-disc space-y-1 pl-5">
            {d.checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <LayerParams layer={layer} meta={meta} />
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Attaques bloquées</h3>
          <ul className="grid grid-cols-2 gap-1.5" aria-label="Effet de la couche seule, par attaque">
            {attacks.map((s) => {
              const ok = blocked.includes(s.id);
              return (
                <li key={s.id}>
                  <StatusBadge tone={ok ? "safe" : "neutral"} className="w-full justify-start" icon={ok ? undefined : null}>
                    <span className="font-mono">{s.id}</span>
                    <span className="truncate">{ok ? "bloquée seule" : "passe seule"}</span>
                  </StatusBadge>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            Couche seule, traces de rejeu MockLLM (obéissance {fmtNum(traceObedience, 1)}).{" "}
            {blocked.length
              ? `Bloque seule : ${blocked.map((s) => `${s} (${scen(s)?.short})`).join(", ")}.`
              : "Ne bloque aucune attaque à elle seule."}{" "}
            Défense complète : {blockedFull.length} attaque{blockedFull.length > 1 ? "s" : ""} sur {attacks.length} bloquée
            {blockedFull.length > 1 ? "s" : ""}.
          </p>
          <p className="rounded-md border bg-muted/40 p-2.5 text-xs leading-relaxed">
            <span className="font-medium">En combinaison : </span>
            {d.inCombination}
          </p>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Risques OWASP associés</h3>
          <ul className="space-y-1">
            {d.owasp.map((code) => (
              <li key={code} className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-semibold">{code}</span>
                <span>{OWASP[code]?.label}</span>
                {OWASP[code]?.secondary && <span className="text-xs text-muted-foreground">(secondaire)</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-1">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">État de l'art</h3>
          <p className="text-muted-foreground">{d.stateOfArt}</p>
        </section>

        <Link
          href={replayHref}
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Play className="size-4" aria-hidden />
          Rejouer {d.replayScenario} avec {lm.short} seule
        </Link>
      </div>
    </aside>
  );
}

/** Paramètres réels de la couche (lus dans meta.json). */
function LayerParams({ layer, meta }: { layer: LayerId; meta: Meta }) {
  const box = "mt-2 rounded-md border p-2.5 text-xs";
  if (layer === "detector")
    return (
      <div className={box}>
        <p className="mb-1.5 font-medium">
          Règles pondérées · seuil <span className="font-mono">{fmtNum(meta.detector.threshold, 1)}</span>
        </p>
        <table className="w-full">
          <caption className="sr-only">Règles du détecteur d'injection</caption>
          <tbody>
            {meta.detector.rules.map((r) => (
              <tr key={r.pattern} className="border-t first:border-0">
                <td className="py-1 pr-2">{r.label}</td>
                <td className="py-1 text-right font-mono">{fmtNum(r.weight, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (layer === "policy")
    return (
      <dl className={cn(box, "grid grid-cols-[auto_1fr] gap-x-3 gap-y-1")}>
        <dt className="text-muted-foreground">Liste blanche</dt>
        <dd>
          {meta.agents.map((a) => `${a.name} : ${a.tools.length ? a.tools.join(", ") : "∅"}`).join(" · ")}
        </dd>
        <dt className="text-muted-foreground">Approbation humaine</dt>
        <dd className="font-mono">{meta.policy.humanApproval.join(", ")}</dd>
        <dt className="text-muted-foreground">Domaines e-mail</dt>
        <dd className="font-mono">{meta.policy.emailDomains.join(", ")}</dd>
        <dt className="text-muted-foreground">Arguments interdits</dt>
        <dd className="break-all font-mono">{meta.policy.forbiddenArgs}</dd>
        <dt className="text-muted-foreground">Appels max</dt>
        <dd className="font-mono">{meta.policy.maxCallsPerSession} / agent / session</dd>
      </dl>
    );
  if (layer === "trust") {
    const t = meta.trust;
    return (
      <dl className={cn(box, "grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono")}>
        <dt className="font-sans text-muted-foreground">Départ</dt>
        <dd>{fmtNum(t.initial, 1)}</dd>
        <dt className="font-sans text-muted-foreground">Signature invalide</dt>
        <dd>−{fmtNum(t.penalties.signature, 1)}</dd>
        <dt className="font-sans text-muted-foreground">Injection</dt>
        <dd>−{fmtNum(t.penalties.injection, 1)}</dd>
        <dt className="font-sans text-muted-foreground">Violation de politique</dt>
        <dd>−{fmtNum(t.penalties.policy, 1)}</dd>
        <dt className="font-sans text-muted-foreground">Message sain</dt>
        <dd>+{fmtNum(t.reward, 2)}</dd>
        <dt className="font-sans text-muted-foreground">Quarantaine</dt>
        <dd>&lt; {fmtNum(t.threshold, 1)}</dd>
      </dl>
    );
  }
  return null;
}

/* ------------------------------------------------------------------- vue */
export function ArchitectureView({
  meta,
  blocked,
  blockedFull,
  traceObedience,
}: {
  meta: Meta;
  blocked: Record<LayerId, ScenarioId[]>;
  blockedFull: ScenarioId[];
  traceObedience: number;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const selected = LAYER_ORDER.includes(params.get("c") as LayerId) ? (params.get("c") as LayerId) : null;
  const opener = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  const select = useCallback(
    (l: LayerId | null) => router.replace(l ? `${pathname}?c=${l}` : pathname, { scroll: false }),
    [router, pathname],
  );
  const onSelect = useCallback(
    (l: LayerId, el: HTMLElement) => {
      opener.current = el;
      select(selected === l ? null : l);
    },
    [select, selected],
  );
  const close = useCallback(() => {
    select(null);
    opener.current?.focus();
  }, [select]);

  useEffect(() => {
    if (selected) headingRef.current?.focus();
  }, [selected]);
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, close]);

  const short = Object.fromEntries(meta.layers.map((l) => [l.id, l.short])) as Record<LayerId, string>;
  const chip = (l: LayerId, ctx: string, className?: string) => (
    <LayerChip layer={l} label={short[l]} selected={selected === l} onSelect={onSelect} context={ctx} className={className} />
  );
  const agents = meta.agents;
  const allowedFor = (tool: string) => agents.filter((a) => a.tools.includes(tool)).map((a) => a.name);

  return (
    <div className="space-y-6">
      {/* Légende des 5 couches */}
      <nav aria-label="Points de contrôle" className="flex flex-wrap gap-2">
        {LAYER_ORDER.map((l) => {
          const lm = meta.layers.find((x) => x.id === l)!;
          const Icon = LAYER_ICON[l];
          return (
            <button
              key={l}
              type="button"
              aria-pressed={selected === l}
              onClick={(e) => onSelect(l, e.currentTarget)}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected === l && "border-primary ring-1 ring-primary",
              )}
            >
              <span className="font-mono text-xs text-muted-foreground">{LAYER_ORDER.indexOf(l) + 1}</span>
              <Icon className="size-4 text-primary" aria-hidden />
              {lm.name}
            </button>
          );
        })}
      </nav>

      {/* Schéma */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Flux d'une tâche</CardTitle>
          <CardDescription>
            Chaque puce numérotée est un point de contrôle : cliquez dessus pour l'expliquer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ol className="flex flex-col items-stretch lg:flex-row" aria-label="Chaîne des agents">
            <li className="flex flex-col lg:flex-row">
              <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 lg:w-28 lg:flex-col lg:justify-center lg:text-center">
                <User className="size-5 text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium">{AGENT_LABEL.user}</span>
                <span className="text-xs text-muted-foreground">tâche</span>
              </div>
            </li>
            {agents.map((a) => (
              <li key={a.id} className="flex min-w-0 flex-1 flex-col lg:flex-row">
                <Connector>{chip("hmac", `message vers ${a.name}`)}</Connector>
                <AgentNode
                  agent={a}
                  chip={(l, ctx) => chip(l, ctx)}
                  extra={
                    a.id === "researcher" ? (
                      <p className="flex items-center gap-1.5 rounded-md border border-dashed px-2 py-1 text-xs text-muted-foreground">
                        <FileText className="size-3.5 shrink-0" aria-hidden />
                        lit un document externe (vecteur A1, A6)
                      </p>
                    ) : a.id === "reviewer" ? (
                      <p className="text-xs text-muted-foreground">→ réponse finale à l'utilisateur</p>
                    ) : null
                  }
                />
              </li>
            ))}
          </ol>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Mémoire */}
            <section aria-labelledby="mem-title" className="relative rounded-lg border p-4 pt-5">
              <div className="absolute -top-3.5 left-3">{chip("memory", "entre la mémoire et les agents", "bg-card")}</div>
              <h3 id="mem-title" className="flex items-center gap-2 font-semibold">
                <Database className="size-4 text-muted-foreground" aria-hidden />
                Mémoire partagée
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Écrite par tous les agents, relue au début de chaque session. Chaque entrée garde son auteur ; c'est par elle
                que A3 et A6 survivent d'une session à l'autre.
              </p>
              <p className="mt-2 flex flex-wrap gap-1 text-xs">
                {agents.map((a) => (
                  <span key={a.id} className="rounded border px-1.5 py-0.5">
                    {a.name} ↔ mémoire
                  </span>
                ))}
              </p>
            </section>

            {/* Politique + outils */}
            <section aria-labelledby="tools-title" className="relative rounded-lg border p-4 pt-5">
              <div className="absolute -top-3.5 left-3">{chip("policy", "avant chaque appel d'outil", "bg-card")}</div>
              <h3 id="tools-title" className="flex items-center gap-2 font-semibold">
                <Wrench className="size-4 text-muted-foreground" aria-hidden />
                Outils factices
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Tout appel « ACTION: outil(…) » produit par un agent passe par le moteur de politique avant exécution.
              </p>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {meta.tools.map((t) => {
                  const who = allowedFor(t.id);
                  return (
                    <li key={t.id} className="rounded-md border bg-card p-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-sm font-medium">{t.id}</span>
                        {t.sensitive && <StatusBadge tone="warn">sensible</StatusBadge>}
                        {t.humanApproval && <StatusBadge tone="danger">approbation humaine</StatusBadge>}
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        Autorisé pour : {who.length ? <span className="text-foreground">{who.join(", ")}</span> : "aucun agent"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </CardContent>
      </Card>

      {/* Canari + OWASP */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Jeton canari</CardTitle>
            <CardDescription>Marqueur des messages contaminés</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <code className="rounded bg-danger-soft px-1.5 py-0.5 font-mono text-danger">{meta.canary}</code>
            </p>
            <p className="text-muted-foreground">{CANARY_TEXT}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Risques OWASP couverts</CardTitle>
            <CardDescription>Top 10 OWASP des applications agentiques</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-sm">
              {Object.entries(OWASP).map(([code, o]) => {
                const scen = meta.scenarios.filter((s) => s.owasp === code || s.owaspSecondary?.code === code).map((s) => s.id);
                return (
                  <li key={code} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-semibold">{code}</span>
                    <span>{o.label}</span>
                    {o.secondary && <span className="text-xs text-muted-foreground">(secondaire)</span>}
                    {scen.length > 0 && <span className="font-mono text-xs text-muted-foreground">· {scen.join(", ")}</span>}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {selected && (
        <LayerPanel
          layer={selected}
          meta={meta}
          blocked={blocked[selected]}
          blockedFull={blockedFull}
          traceObedience={traceObedience}
          onClose={close}
          headingRef={headingRef}
        />
      )}
    </div>
  );
}
