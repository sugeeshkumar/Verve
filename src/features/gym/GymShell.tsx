"use client";

// GymShell — the Gym mini-app's own frame: Matte Mint identity (flat
// matte black, mint-green accent, quiet premium cards, SetGraph-like),
// its own navigation (Today · Plan · Library · Progress) and a
// persistent exit back to the Verve hub. No moving wallpaper, no
// particles — the 2D recovery body map is the visual hero.
// Data-safety banners are inherited from the kernel.

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import DataSafetyBanners from "@/components/shell/DataSafetyBanners";

const NAV = [
  { href: "/gym", label: "Today", icon: "🏋️" },
  { href: "/gym/plan", label: "Plan", icon: "🗓️" },
  { href: "/gym/library", label: "Library", icon: "📚" },
  { href: "/gym/progress", label: "Progress", icon: "📈" },
];

export default function GymShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme } = usePlanner();

  return (
    <div data-theme={theme} data-app="gym">
      <div className="gym-wrap">
        <header className="gym-top">
          <Link href="/" className="gym-exit" aria-label="Back to Verve hub">
            ← Verve
          </Link>
          <span className="gym-brand">GYM</span>
          <nav className="gym-topnav" aria-label="Gym">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={pathname === item.href ? "sel" : undefined}
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <main id="gym-main" key={pathname} className="gym-page">
          <DataSafetyBanners />
          {children}
        </main>
      </div>
      <nav className="gym-tabs" aria-label="Gym">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={pathname === item.href ? "sel" : undefined}
            aria-current={pathname === item.href ? "page" : undefined}
          >
            <span className="gym-tab-icon" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
