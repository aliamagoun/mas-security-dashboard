"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NAV } from "@/lib/data/ui";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { ThemeToggle } from "./theme-toggle";

function isActive(path: string, href: string) {
  const p = path.replace(/\/$/, "") || "/";
  return href === "/" ? p === "/" : p.startsWith(href);
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <ul className="space-y-0.5">
      {NAV.map((item) => {
        const active = isActive(path, item.href);
        const inner = (
          <>
            <NavIcon name={item.icon} className="size-4 shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{item.label}</span>
              <span className="truncate text-xs text-muted-foreground">
                {item.ready ? item.description : "Bientôt disponible"}
              </span>
            </span>
          </>
        );
        return (
          <li key={item.href}>
            {item.ready ? (
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-2 transition-colors duration-150",
                  "hover:bg-accent hover:text-accent-foreground",
                  active && "border-primary bg-accent text-accent-foreground",
                )}
              >
                {inner}
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="flex items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-2 opacity-50"
              >
                {inner}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Brand() {
  return (
    <Link href="/replay" className="flex items-center gap-2.5 rounded-md px-1 py-1">
      <span className="grid size-8 place-items-center rounded-md bg-primary/15 text-primary">
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block font-mono text-sm font-semibold tracking-tight">MAS·SOC</span>
        <span className="block text-xs text-muted-foreground">Attaques multi-agents</span>
      </span>
    </Link>
  );
}

export function AppSidebar() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Barre mobile */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-sidebar/95 px-4 backdrop-blur lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          className="grid size-11 place-items-center rounded-md hover:bg-accent"
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 top-14 z-30 lg:hidden">
          <button
            type="button"
            aria-label="Fermer le menu"
            className="absolute inset-0 bg-background/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <nav
            id="mobile-nav"
            aria-label="Navigation principale"
            className="relative flex h-full w-72 flex-col gap-4 overflow-y-auto border-r bg-sidebar p-3"
          >
            <NavList onNavigate={() => setOpen(false)} />
            <div className="mt-auto border-t pt-3">
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}

      {/* Barre latérale bureau */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar p-3 lg:flex">
        <Brand />
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto">
          <NavList />
        </nav>
        <div className="space-y-2 border-t pt-3">
          <p className="px-3 text-xs leading-relaxed text-muted-foreground">
            PFM · IA avancée en cybersécurité
            <br />
            ENSA Béni Mellal
          </p>
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}
