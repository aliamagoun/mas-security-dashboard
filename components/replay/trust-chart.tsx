"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "framer-motion";
import { AGENT_COLOR, AGENT_DASH, AGENT_LABEL, AGENT_ORDER, fmtNum } from "@/lib/data/ui";
import type { TrustSnapshot } from "@/lib/types";

export function TrustChart({ snapshots, threshold }: { snapshots: TrustSnapshot[]; threshold: number }) {
  const reduce = useReducedMotion();
  const data = snapshots.map((s) => ({
    session: s.session,
    label: s.session === 0 ? "Départ" : `S${s.session}`,
    ...s.scores,
  }));
  const summary = AGENT_ORDER.map(
    (a) => `${AGENT_LABEL[a]} : ${data.map((d) => fmtNum(d[a] as number)).join(" → ")}`,
  ).join(" ; ");

  return (
    <figure className="h-64 w-full" aria-label={`Score de confiance par session. ${summary}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} />
          <YAxis
            domain={[0, 1]}
            ticks={[...new Set([0, 0.25, threshold, 0.5, 0.75, 1])].sort((a, b) => a - b)}
            stroke="var(--muted-foreground)"
            fontSize={12}
            tickLine={false}
            tickFormatter={(v) => fmtNum(v)}
          />
          <ReferenceLine
            y={threshold}
            stroke="var(--danger)"
            strokeDasharray="4 4"
            label={{
              value: `Quarantaine < ${fmtNum(threshold)}`,
              position: "insideBottomRight",
              fill: "var(--danger)",
              fontSize: 11,
            }}
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--popover-foreground)",
              fontSize: 12,
            }}
            formatter={(v: number, name: string) => [fmtNum(v), AGENT_LABEL[name] ?? name]}
          />
          <Legend formatter={(name: string) => AGENT_LABEL[name] ?? name} wrapperStyle={{ fontSize: 12 }} />
          {AGENT_ORDER.map((a) => (
            <Line
              key={a}
              type="monotone"
              dataKey={a}
              stroke={AGENT_COLOR[a]}
              strokeDasharray={AGENT_DASH[a]}
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
              isAnimationActive={!reduce}
              animationDuration={600}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
