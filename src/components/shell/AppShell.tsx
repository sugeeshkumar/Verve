"use client";

// AppShell — Verve frame: wordmark, navigation, data-safety banners.
// Desktop: quiet top nav. Mobile: bottom nav. Theme variables cascade
// from [data-theme] on the wrapper.

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import AmbientBackground from "@/components/shell/AmbientBackground";
import DataSafetyBanners from "@/components/shell/DataSafetyBanners";

const NAV = [
  { href: "/", label: "Overview", icon: "🌅" },
  { href: "/week", label: "Agenda", icon: "📅" },
  { href: "/today", label: "Habits", icon: "🌷" },
  { href: "/life", label: "Life", icon: "💜" },
  { href: "/gym", label: "Gym", icon: "🏋️" },
];

// Bloom rooms — desktop sidebar. Every room routes somewhere real:
// built rooms anchor into Growth/Life sections, the rest land on the
// closest existing section (labelled honestly there as coming next).
const ROOMS = [
  { href: "/", label: "Overview", icon: "🌅" },
  { href: "/week", label: "Agenda", icon: "📅" },
  { href: "/today", label: "Habits", icon: "🌱" },
  { href: "/growth#reading-nook", label: "Reading nook", icon: "📚" },
  { href: "/life#medication", label: "Medication", icon: "💊" },
  { href: "/life#savings-jars", label: "Savings jars", icon: "🫙" },
  { href: "/life#happiness-jar", label: "Happiness jar", icon: "💜" },
  { href: "/life#future-me", label: "Dear future me", icon: "✉️" },
  { href: "/life#year-in-colour", label: "Year in colour", icon: "🎨" },
  { href: "/life#travel", label: "Travel", icon: "✈️" },
  { href: "/life#home", label: "Home", icon: "🏠" },
  { href: "/today#wellbeing", label: "Wellbeing Studio", icon: "🧘" },
  { href: "/life#vision-board", label: "Vision board", icon: "✨" },
  { href: "/growth", label: "Growth & goals", icon: "🌿" },
  { href: "/journal", label: "Notebook", icon: "📓" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { theme, state } = usePlanner();

  return (
    <div data-theme={theme} data-palette={state.bloom.palette} data-landscape={state.bloom.landscape} className="shell">
      <AmbientBackground />
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="bloom-sidebar" aria-label="Rooms">
        <Link href="/" className="bloom-brand">Verve ✦ 2027<small>FROM SUNRISE TO MOONLIGHT</small></Link>
        {ROOMS.map((r) => (
          <Link key={r.href + r.label} href={r.href}
            className={pathname === r.href.split("#")[0] && !r.href.includes("#") ? "bloom-room sel" : "bloom-room"}>
            <span aria-hidden="true">{r.icon}</span>{r.label}
          </Link>
        ))}
        <Link href="/gym" className="bloom-room gym-room">
          <span aria-hidden="true">🏋️</span>
          <span>Gym<small>Matte Mint · unchanged</small></span>
        </Link>
      </aside>
      <header className="topbar">
        <Link href="/" className="wordmark" aria-label="Verve — home">
          <span className="wordmark-leaf" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 21 C12 12 6 6 2 5 C3 14 7 20 12 21Z" fill="var(--accent)" opacity=".6" />
              <path d="M12 21 C12 12 18 6 22 5 C21 14 17 20 12 21Z" fill="var(--accent)" />
              <path d="M12 21 V9" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <span className="wordmark-name">Verve</span>
          <span className="wordmark-tag">Grow at your own pace</span>
        </Link>
        <nav className="topnav" aria-label="Primary">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "nav-link sel" : "nav-link"}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              <span className="nav-label">{item.label}</span>
              {pathname === item.href && (
                <motion.span
                  className="nav-indicator"
                  layoutId={reduce ? undefined : "nav-indicator"}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                />
              )}
            </Link>
          ))}
        </nav>
      </header>

      <main id="main" className="app">
        <DataSafetyBanners />
        <motion.div
          key={pathname}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
        <footer className="footer">
          <span>Verve · Grow at your own pace</span>
          <span className="footer-dot">·</span>
          <span>Your data lives only in this browser</span>
        </footer>
      </main>

      <nav className="tabs" aria-label="Primary">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={pathname === item.href ? "tab sel" : "tab"}
            aria-current={pathname === item.href ? "page" : undefined}
          >
            <span className="tab-icon" aria-hidden="true">{item.icon}</span>
            <span className="tab-label">{item.label}</span>
            {pathname === item.href && (
              <motion.span
                className="tab-indicator"
                layoutId={reduce ? undefined : "tab-indicator"}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                aria-hidden="true"
              />
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
