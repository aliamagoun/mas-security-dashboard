"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface BarSeries {
  key: string;
  name: string;
  color: string;
}

export interface BarDatum {
  label: string;
  title?: string;
  [k: string]: string | number | null | undefined;
}

/**
 * Barres groupées (2 séries) : un seul axe, valeurs écrites au-dessus des barres
 * (identité jamais portée par la seule couleur), infobulle au survol, vue tableau.
 */
export function GroupedBars({
  data,
  series,
  format,
  labelFormat,
  domainMax,
  height = 280,
  caption,
  rowHeader = "Scénario",
}: {
  data: BarDatum[];
  series: BarSeries[];
  format: (v: number | null | undefined) => string;
  /** Format compact des étiquettes posées sur les barres (défaut : format). */
  labelFormat?: (v: number | null | undefined) => string;
  domainMax: number;
  height?: number;
  caption: string;
  /** En-tête de la première colonne du tableau de secours. */
  rowHeader?: string;
}) {
  const reduce = useReducedMotion();
  // Sur petit écran, les étiquettes de barres groupées se chevauchent : on les masque
  // (valeurs toujours disponibles dans l'infobulle et le tableau).
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const showLabels = !(narrow && series.length > 1);
  return (
    <figure className="space-y-2">
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: -16 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" interval={0} stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
            <YAxis
              domain={[0, domainMax]}
              stroke="var(--muted-foreground)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => format(v)}
              width={56}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                color: "var(--popover-foreground)",
                fontSize: 12,
              }}
              labelFormatter={(l, p) => (p?.[0]?.payload?.title as string) ?? l}
              formatter={(v: number, name: string) => [format(v), name]}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              iconType="square"
              formatter={(value: string) => <span style={{ color: "var(--muted-foreground)" }}>{value}</span>}
            />
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                fill={s.color}
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                isAnimationActive={!reduce}
              >
                {showLabels && <LabelList
                  dataKey={s.key}
                  position="top"
                  // Espaces insécables : Recharts ne coupe pas l'étiquette sur U+00A0.
                  formatter={(v: number) => (labelFormat ?? format)(v).replace(/ /g, " ")}
                  fill="var(--foreground)"
                  style={{ fill: "var(--foreground)", fontSize: 10, fontFamily: "var(--font-mono)" }}
                />}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-xs">
        <summary className="text-muted-foreground hover:text-foreground">Voir le tableau</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">{rowHeader}</th>
              {series.map((s) => (
                <th key={s.key} scope="col" className="py-1 pr-2 text-right font-medium">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {data.map((d) => (
              <tr key={d.label} className="border-t">
                <th scope="row" className="py-1 pr-2 font-sans font-normal">
                  {d.title ?? d.label}
                </th>
                {series.map((s) => (
                  <td key={s.key} className="py-1 pr-2 text-right">
                    {format(d[s.key] as number | null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}
