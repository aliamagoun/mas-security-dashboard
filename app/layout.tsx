import type { Metadata } from "next";
import { Fira_Code, Fira_Sans } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { ThemeFromQuery } from "@/components/layout/theme-from-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const firaSans = Fira_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fira-sans",
  display: "swap",
});
const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-fira-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "MAS·SOC — Détection d'attaques multi-agents", template: "%s · MAS·SOC" },
  description:
    "Dashboard du PFM « Détection d'attaques dans les systèmes multi-agents IA » : attaques A1–A6, défense en 5 couches, résultats MockLLM et Llama 3.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${firaSans.variable} ${firaCode.variable}`}>
      <body className="min-h-dvh font-sans">
        <a
          href="#contenu"
          className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Aller au contenu
        </a>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <ThemeFromQuery />
          <TooltipProvider delayDuration={200}>
            <div className="flex min-h-dvh flex-col lg:flex-row">
              <AppSidebar />
              <main id="contenu" className="bg-grid min-w-0 flex-1">
                <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 md:px-8 md:py-8">{children}</div>
              </main>
            </div>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
