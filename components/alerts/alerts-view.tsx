"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Play, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ALERT_SOURCE_LABEL,
  ALERTS_URL,
  applyFilters,
  DEFAULT_PAGE_SIZE,
  downloadText,
  enrich,
  FILTER_KEYS,
  type AlertRow,
  type FilterKey,
  type Filters,
  PAGE_SIZES,
  SORT_KEYS,
  type SortKey,
  sortRows,
  toCsv,
} from "@/lib/data/alerts";
import { AGENT_LABEL, ALERT_KIND_LABEL, fmtNum, LAYER_LABEL } from "@/lib/data/ui";
import type { AlertKind, AlertRecord, Meta } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_TONE: Record<AlertKind, Tone> = {
  signature: "danger",
  injection: "warn",
  policy: "warn",
  quarantine: "danger",
  memory: "info",
};

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "id", label: "N°", className: "w-14" },
  { key: "scenario", label: "Scénario" },
  { key: "session", label: "Session", className: "w-20" },
  { key: "agent", label: "Agent" },
  { key: "layer", label: "Couche" },
  { key: "rule", label: "Règle" },
  { key: "score", label: "Score", className: "w-20" },
  { key: "source", label: "Source" },
];

const FILTER_LABEL: Record<FilterKey, string> = {
  scenario: "Scénario",
  session: "Session",
  agent: "Agent",
  layer: "Couche",
  rule: "Règle",
  source: "Source",
};

function SortHeader({
  col,
  sort,
  dir,
  onSort,
}: {
  col: (typeof COLUMNS)[number];
  sort: SortKey;
  dir: "asc" | "desc";
  onSort: (k: SortKey) => void;
}) {
  const active = sort === col.key;
  const Icon = active ? (dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("whitespace-nowrap px-2 py-2 text-left font-medium", col.className)}
    >
      <button
        type="button"
        onClick={() => onSort(col.key)}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground",
          active && "text-foreground",
        )}
      >
        {col.label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden />
        <span className="sr-only">{active ? (dir === "asc" ? "(tri croissant)" : "(tri décroissant)") : "(trier)"}</span>
      </button>
    </th>
  );
}

export function AlertsView({ meta }: { meta: Meta }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [raw, setRaw] = useState<AlertRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(ALERTS_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: { alerts: AlertRecord[] }) => alive && setRaw(d.alerts))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const scenarioName = useMemo(() => Object.fromEntries(meta.scenarios.map((s) => [s.id, s.name])), [meta]);
  const display = useCallback(
    (r: AlertRow, k: SortKey): string => {
      switch (k) {
        case "agent":
          return AGENT_LABEL[r.agent] ?? r.agent;
        case "layer":
          return LAYER_LABEL[r.layer] ?? r.layer;
        case "scenario":
          return r.scenario;
        case "source":
          return ALERT_SOURCE_LABEL[r.source] ?? r.source;
        case "rule":
          return r.rule;
        default:
          return String(r[k] ?? "");
      }
    },
    [],
  );

  const rows = useMemo(
    () =>
      raw
        ? enrich(raw, meta.configs, (a) =>
            [AGENT_LABEL[a.agent] ?? a.agent, LAYER_LABEL[a.layer], ALERT_KIND_LABEL[a.kind], a.scenario, scenarioName[a.scenario] ?? ""].join(" "),
          )
        : [],
    [raw, meta.configs, scenarioName],
  );

  // --- état dans l'URL
  const filters: Filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ""]).filter(([, v]) => v)),
    [params],
  );
  const q = params.get("q") ?? "";
  const sort = (SORT_KEYS.includes(params.get("sort") as SortKey) ? params.get("sort") : "id") as SortKey;
  const dir = params.get("dir") === "desc" ? "desc" : "asc";
  const sizeParam = Number(params.get("size"));
  const size = (PAGE_SIZES as readonly number[]).includes(sizeParam) ? sizeParam : DEFAULT_PAGE_SIZE;
  const pageParam = Math.max(1, Number(params.get("page")) || 1);

  const setParams = useCallback(
    (patch: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      if (resetPage) next.delete("page");
      const s = next.toString();
      router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
    },
    [params, router, pathname],
  );

  // Recherche : saisie locale, synchronisée dans l'URL après une courte pause.
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => setParams({ q: search }), 250);
    return () => clearTimeout(t);
  }, [search, q, setParams]);

  const filtered = useMemo(() => applyFilters(rows, filters, q), [rows, filters, q]);
  const sorted = useMemo(() => sortRows(filtered, sort, dir, display), [filtered, sort, dir, display]);
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const page = Math.min(pageParam, pages);
  const visible = sorted.slice((page - 1) * size, page * size);

  // Options de filtre : calculées sur les alertes filtrées par les AUTRES critères (filtres combinables).
  const options = useMemo(() => {
    const out = {} as Record<FilterKey, { value: string; label: string; count: number }[]>;
    for (const k of FILTER_KEYS) {
      const others = { ...filters, [k]: "" };
      const subset = applyFilters(rows, others, q);
      const counts = new Map<string, number>();
      for (const r of subset) {
        const v = String(k === "source" ? r.source : r[k]);
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      if (filters[k] && !counts.has(filters[k]!)) counts.set(filters[k]!, 0);
      const label = (v: string) =>
        k === "agent"
          ? (AGENT_LABEL[v] ?? v)
          : k === "layer"
            ? (LAYER_LABEL[v as keyof typeof LAYER_LABEL] ?? v)
            : k === "scenario"
              ? `${v} · ${scenarioName[v] ?? ""}`
              : k === "session"
                ? `Session ${v}`
                : k === "source"
                  ? (ALERT_SOURCE_LABEL[v] ?? v)
                  : v;
      out[k] = [...counts.entries()]
        .map(([value, count]) => ({ value, label: label(value), count }))
        .sort((a, b) =>
          k === "session" || k === "scenario" ? a.value.localeCompare(b.value, "fr", { numeric: true }) : a.label.localeCompare(b.label, "fr"),
        );
    }
    return out;
  }, [rows, filters, q, scenarioName]);

  const onSort = (k: SortKey) => setParams({ sort: k, dir: sort === k && dir === "asc" ? "desc" : "asc" });
  const activeCount = Object.keys(filters).length + (q ? 1 : 0);

  const exportCsv = () => {
    const header = ["N°", "Scénario", "Session", "Agent", "Couche", "Type", "Règle", "Score", "Type de score", "Détail", "Configuration", "Source", "Lien de rejeu"];
    const origin = window.location.origin;
    const lines = sorted.map((r) => [
      r.id,
      r.scenario,
      r.session,
      AGENT_LABEL[r.agent] ?? r.agent,
      LAYER_LABEL[r.layer] ?? r.layer,
      ALERT_KIND_LABEL[r.kind] ?? r.kind,
      r.rule,
      r.score == null ? "" : String(r.score).replace(".", ","),
      r.scoreKind ?? "",
      r.detail,
      r.config,
      ALERT_SOURCE_LABEL[r.source] ?? r.source,
      origin + r.replayHref,
    ]);
    downloadText(`alertes-mas-soc-${sorted.length}.csv`, toCsv(header, lines));
  };

  if (error) {
    return (
      <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm">
        Impossible de charger {ALERTS_URL} ({error}).
      </p>
    );
  }

  const selectCls =
    "h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="min-w-0 flex-1 space-y-1.5">
              <label htmlFor="alert-search" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Recherche plein texte
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input
                  id="alert-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Règle, agent, détail… (ex. evil.com, quarantaine)"
                  className={cn(selectCls, "pl-8")}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setParams(Object.fromEntries([...FILTER_KEYS, "q"].map((k) => [k, null])))} disabled={!activeCount}>
                <X className="size-4" aria-hidden />
                Réinitialiser{activeCount ? ` (${activeCount})` : ""}
              </Button>
              <Button onClick={exportCsv} disabled={!sorted.length}>
                <Download className="size-4" aria-hidden />
                Exporter CSV ({sorted.length})
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {FILTER_KEYS.map((k) => (
              <div key={k} className={cn("min-w-0 space-y-1.5", k === "rule" && "col-span-2 md:col-span-1")}>
                <label htmlFor={`f-${k}`} className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {FILTER_LABEL[k]}
                </label>
                <select id={`f-${k}`} value={filters[k] ?? ""} onChange={(e) => setParams({ [k]: e.target.value })} className={selectCls}>
                  <option value="">Tous</option>
                  {options[k]?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label} ({o.count})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Compteur + taille de page */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm" aria-live="polite">
          {raw ? (
            <>
              <strong className="font-mono tabular-nums">{sorted.length}</strong> alerte{sorted.length > 1 ? "s" : ""} sur{" "}
              <span className="font-mono tabular-nums">{rows.length}</span>
            </>
          ) : (
            "Chargement des alertes…"
          )}
        </p>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="page-size" className="text-muted-foreground">
            Par page
          </label>
          <select id="page-size" value={size} onChange={(e) => setParams({ size: e.target.value })} className={cn(selectCls, "w-20")}>
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tableau (≥ md) */}
      <div className="hidden overflow-x-auto rounded-lg border bg-card md:block">
        <table className="w-full min-w-[880px] text-sm">
          <caption className="sr-only">
            Journal des alertes, trié par {COLUMNS.find((c) => c.key === sort)?.label} ({dir === "asc" ? "croissant" : "décroissant"}), page {page} sur {pages}
          </caption>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              {COLUMNS.map((c) => (
                <SortHeader key={c.key} col={c} sort={sort} dir={dir} onSort={onSort} />
              ))}
              <th scope="col" className="px-2 py-2 text-left font-medium">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr
                key={r.id}
                className="cursor-pointer border-b align-top last:border-0 hover:bg-accent/50"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) return;
                  router.push(r.replayHref);
                }}
              >
                <td className="px-2 py-2 font-mono text-xs tabular-nums text-muted-foreground">{r.id}</td>
                <td className="px-2 py-2">
                  <span className="font-mono text-xs font-semibold">{r.scenario}</span>
                  <span className="block text-xs text-muted-foreground">{scenarioName[r.scenario]}</span>
                </td>
                <td className="px-2 py-2 font-mono tabular-nums">{r.session}</td>
                <td className="px-2 py-2">{AGENT_LABEL[r.agent] ?? r.agent}</td>
                <td className="px-2 py-2">
                  <StatusBadge tone={KIND_TONE[r.kind]}>{LAYER_LABEL[r.layer]}</StatusBadge>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{ALERT_KIND_LABEL[r.kind]}</span>
                </td>
                <td className="max-w-[320px] px-2 py-2">
                  <span className="block">{r.rule}</span>
                  {r.detail !== r.rule && <span className="block font-mono text-xs text-muted-foreground">{r.detail}</span>}
                </td>
                <td className="px-2 py-2 font-mono tabular-nums">
                  {r.score == null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <>
                      {fmtNum(r.score)}
                      <span className="block font-sans text-[11px] text-muted-foreground">{r.scoreKind}</span>
                    </>
                  )}
                </td>
                <td className="px-2 py-2 text-xs text-muted-foreground">
                  {ALERT_SOURCE_LABEL[r.source] ?? r.source}
                  <span className="block font-mono">{r.config}</span>
                </td>
                <td className="px-2 py-2">
                  <Link
                    href={r.replayHref}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1 text-xs font-medium text-primary hover:underline"
                    aria-label={`Rejouer ${r.scenario} pour l'alerte n° ${r.id}`}
                  >
                    <Play className="size-3.5" aria-hidden />
                    Rejouer
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cartes (mobile) */}
      <ul className="space-y-2 md:hidden" aria-label="Alertes">
        {visible.map((r) => (
          <li key={r.id} className="rounded-lg border bg-card p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">n° {r.id}</span>
              <span className="font-mono text-xs font-semibold">{r.scenario}</span>
              <span className="text-xs text-muted-foreground">session {r.session}</span>
              <StatusBadge tone={KIND_TONE[r.kind]} className="ml-auto">
                {LAYER_LABEL[r.layer]}
              </StatusBadge>
            </div>
            <p className="mt-2">{r.rule}</p>
            {r.detail !== r.rule && <p className="mt-0.5 break-words font-mono text-xs text-muted-foreground">{r.detail}</p>}
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Agent</dt>
              <dd>{AGENT_LABEL[r.agent] ?? r.agent}</dd>
              <dt className="text-muted-foreground">Score</dt>
              <dd className="font-mono">{r.score == null ? "—" : `${fmtNum(r.score)} (${r.scoreKind})`}</dd>
              <dt className="text-muted-foreground">Source</dt>
              <dd className="break-words">
                {ALERT_SOURCE_LABEL[r.source] ?? r.source} · <span className="font-mono">{r.config}</span>
              </dd>
            </dl>
            <Link href={r.replayHref} className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-medium text-primary hover:underline">
              <Play className="size-3.5" aria-hidden />
              Rejouer {r.scenario}
            </Link>
          </li>
        ))}
      </ul>

      {raw && !visible.length && <p className="rounded-md border p-4 text-center text-sm text-muted-foreground">Aucune alerte ne correspond à ces critères.</p>}

      {/* Pagination */}
      <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) }, false)}>
          <ChevronLeft className="size-4" aria-hidden />
          Précédente
        </Button>
        <span className="text-sm text-muted-foreground">
          Page <span className="font-mono text-foreground">{page}</span> / <span className="font-mono">{pages}</span>
        </span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setParams({ page: String(page + 1) }, false)}>
          Suivante
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </nav>
    </div>
  );
}
