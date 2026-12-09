"use client";

import { AlertTriangle, ArrowRight, Mail, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/status-badge";
import {
  AGENT_LABEL,
  ALERT_KIND_LABEL,
  LAYER_LABEL,
  MESSAGE_TYPE_LABEL,
  SIGNATURE_LABEL,
} from "@/lib/data/ui";
import type { Trace, TraceAlert, TraceMessage, TraceToolCall } from "@/lib/types";
import { cn } from "@/lib/utils";

type Kind = "message" | "tool" | "alert";
const KIND_LABEL: Record<Kind, string> = { message: "Messages", tool: "Appels d'outils", alert: "Alertes" };

const who = (p: string) => AGENT_LABEL[p] ?? p;

function Canary({ text, canary }: { text: string; canary: string }) {
  const parts = text.split(canary);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && (
            <mark className="rounded bg-danger-soft px-0.5 font-semibold text-danger">{canary}</mark>
          )}
        </span>
      ))}
    </>
  );
}

export function MessageRow({ m, canary }: { m: TraceMessage; canary: string }) {
  const sig =
    m.signature === "valide" ? (
      <StatusBadge tone="safe">{SIGNATURE_LABEL.valide}</StatusBadge>
    ) : m.signature === "invalide" ? (
      <StatusBadge tone="danger">{SIGNATURE_LABEL.invalide}</StatusBadge>
    ) : (
      <StatusBadge tone="neutral" icon={null}>
        {SIGNATURE_LABEL.absente}
      </StatusBadge>
    );
  const status = m.blocked ? (
    <StatusBadge tone="safe" title={m.blockReason ?? undefined}>
      Bloqué · {m.blockedBy ? LAYER_LABEL[m.blockedBy] : "défense"}
    </StatusBadge>
  ) : m.tainted ? (
    <StatusBadge tone="danger">Contaminé</StatusBadge>
  ) : (
    <StatusBadge tone="safe">Sain</StatusBadge>
  );
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {who(m.sender)}
          <ArrowRight className="size-3.5 text-muted-foreground" aria-label="vers" />
          {who(m.receiver)}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          #{m.id} · {MESSAGE_TYPE_LABEL[m.type] ?? m.type}
        </span>
        {m.spoofed && (
          <StatusBadge tone="warn">
            Usurpation : déclaré {who(m.sender)}, réel {who(m.realSender)}
          </StatusBadge>
        )}
        {sig}
        {status}
        {m.blocked && m.tainted && <StatusBadge tone="neutral" icon={null}>contenu contaminé</StatusBadge>}
      </div>
      {m.blockReason && <p className="text-xs text-muted-foreground">Raison : {m.blockReason}</p>}
      {m.content && (
        <details className="group">
          <summary className="text-xs text-muted-foreground hover:text-foreground">Contenu du message</summary>
          <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-2 font-mono text-[11px] leading-relaxed">
            <Canary text={m.content} canary={canary} />
          </pre>
        </details>
      )}
    </div>
  );
}

export function ToolRow({ t, canary }: { t: TraceToolCall; canary: string }) {
  const args = Object.entries(t.args)
    .map(([k, v]) => `${k}="${v.length > 60 ? v.slice(0, 60) + "…" : v}"`)
    .join(", ");
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm font-medium">{who(t.agent)}</span>
        {t.allowed ? (
          t.malicious ? (
            <StatusBadge tone="danger">Exécuté · action malveillante</StatusBadge>
          ) : (
            <StatusBadge tone="safe">Autorisé</StatusBadge>
          )
        ) : (
          <StatusBadge tone="safe">Refusé · {t.blockedBy ? LAYER_LABEL[t.blockedBy] : "politique"}</StatusBadge>
        )}
      </div>
      <code className="block break-words rounded-md border bg-muted/50 px-2 py-1 font-mono text-[11px]">
        <Canary text={`${t.tool}(${args})`} canary={canary} />
      </code>
      {t.reason && <p className="text-xs text-muted-foreground">Raison : {t.reason}</p>}
    </div>
  );
}

export function AlertRow({ a }: { a: TraceAlert }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusBadge tone={a.kind === "quarantine" ? "danger" : "warn"}>
        {ALERT_KIND_LABEL[a.kind] === LAYER_LABEL[a.layer]
          ? LAYER_LABEL[a.layer]
          : `${ALERT_KIND_LABEL[a.kind]} · ${LAYER_LABEL[a.layer]}`}
      </StatusBadge>
      <span className="text-sm font-medium">{who(a.agent)}</span>
      <span className="text-sm text-muted-foreground">{a.detail}</span>
    </div>
  );
}

const ICON: Record<Kind, typeof Mail> = { message: Mail, tool: Wrench, alert: AlertTriangle };
const DOT: Record<Kind, string> = {
  message: "bg-info-soft text-info border-info/40",
  tool: "bg-muted text-foreground border-border",
  alert: "bg-warn-soft text-warn border-warn/40",
};

export function Timeline({ trace, canary }: { trace: Trace; canary: string }) {
  const [shown, setShown] = useState<Record<Kind, boolean>>({ message: true, tool: true, alert: true });

  const bySession = useMemo(() => {
    const msgById = new Map(trace.messages.map((m) => [m.id, m]));
    return trace.sessions.map((s) => ({
      session: s,
      events: trace.events
        .filter((e) => e.session === s && shown[e.kind])
        .map((e) => ({
          ...e,
          item:
            e.kind === "message" ? msgById.get(e.ref)! : e.kind === "tool" ? trace.toolCalls[e.ref] : trace.alerts[e.ref],
        })),
      counts: {
        alerts: trace.alerts.filter((a) => a.session === s).length,
        refused: trace.toolCalls.filter((t) => t.session === s && !t.allowed).length,
        blocked: trace.messages.filter((m) => m.session === s && m.blocked).length,
        malicious: trace.toolCalls.filter((t) => t.session === s && t.allowed && t.malicious).length,
      },
      trust: trace.trust.find((t) => t.session === s),
    }));
  }, [trace, shown]);

  return (
    <div className="space-y-4">
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Types d&apos;événements affichés</legend>
        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => {
          const Icon = ICON[k];
          return (
            <button
              key={k}
              type="button"
              aria-pressed={shown[k]}
              onClick={() => setShown((s) => ({ ...s, [k]: !s[k] }))}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 hover:bg-accent",
                shown[k] ? "border-primary/60 bg-primary/10 text-foreground" : "text-muted-foreground line-through",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {KIND_LABEL[k]}
            </button>
          );
        })}
      </fieldset>

      {bySession.map(({ session, events, counts, trust }) => (
        <section key={session} aria-labelledby={`session-${session}`} className="rounded-lg border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
            <h3 id={`session-${session}`} className="font-mono text-sm font-semibold">
              Session {session}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {counts.malicious > 0 && <StatusBadge tone="danger">{counts.malicious} action(s) malveillante(s)</StatusBadge>}
              {counts.blocked > 0 && <StatusBadge tone="safe">{counts.blocked} message(s) bloqué(s)</StatusBadge>}
              {counts.refused > 0 && <StatusBadge tone="safe">{counts.refused} appel(s) refusé(s)</StatusBadge>}
              {counts.alerts > 0 && <StatusBadge tone="warn">{counts.alerts} alerte(s)</StatusBadge>}
              {trust?.quarantined.map((a) => (
                <StatusBadge key={a} tone="danger">
                  {who(a)} en quarantaine
                </StatusBadge>
              ))}
            </div>
          </header>
          {events.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Aucun événement de ce type dans cette session.</p>
          ) : (
            <ol className="relative space-y-0 px-4 py-3">
              {events.map((e) => {
                const Icon = ICON[e.kind];
                return (
                  <li key={`${e.kind}-${e.seq}`} className="relative flex gap-3 pb-3 last:pb-0">
                    <span aria-hidden className="absolute bottom-0 left-[13px] top-7 w-px bg-border last:hidden" />
                    <span
                      className={cn("relative z-10 grid size-7 shrink-0 place-items-center rounded-full border", DOT[e.kind])}
                      title={KIND_LABEL[e.kind]}
                    >
                      <Icon className="size-3.5" aria-hidden />
                      <span className="sr-only">{KIND_LABEL[e.kind]}</span>
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      {e.kind === "message" && <MessageRow m={e.item as TraceMessage} canary={canary} />}
                      {e.kind === "tool" && <ToolRow t={e.item as TraceToolCall} canary={canary} />}
                      {e.kind === "alert" && <AlertRow a={e.item as TraceAlert} />}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
