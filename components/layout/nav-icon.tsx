import {
  Activity,
  Bell,
  Gauge,
  History,
  LayoutDashboard,
  Network,
  Table2,
  type LucideProps,
} from "lucide-react";
import type { NavItem } from "@/lib/data/ui";

const ICONS = {
  overview: LayoutDashboard,
  live: Activity,
  replay: History,
  ablation: Table2,
  cost: Gauge,
  alerts: Bell,
  architecture: Network,
} as const;

export function NavIcon({ name, ...props }: { name: NavItem["icon"] } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon aria-hidden {...props} />;
}
