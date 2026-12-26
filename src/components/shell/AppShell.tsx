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
import QuickActionHandler from "@/components/shell/QuickActionHandler";

const NAV = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/today", label: "Today", icon: "🌷" },
  { href: "/week", label: "Calendar", icon: "🗓" },
  { href: "/growth", label: "Growth", icon: "🌿" },
  { href: "/life", label: "Life", icon: "🪙" },
  { href: "/journal", label: "Notebook", icon: "📓" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { theme, loadStatus, saveFailed, downloadCorruptRaw, resetAll } = usePlanner();

  return (
    <div data-theme={theme} className="shell">
      <AmbientBackground />
      <QuickActionHandler />
      <a className="skip-link" href="#main">Skip to content</a>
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
        {loadStatus === "corrupt" && (
          <div className="banner banner-warn" role="alert">
            <span>
              Your saved data couldn't be read, so saving is paused and nothing
              has been overwritten. Download the original data, then import a
              backup or start fresh.
            </span>
            <span className="banner-actions">
              <button className="btn ghost" onClick={downloadCorruptRaw}>
                Download original data
              </button>
              <Link className="btn ghost" href="/settings">Import backup</Link>
              <button
                className="btn danger"
                onClick={() => {
                  if (confirm("Erase the unreadable data and start fresh? Download it first if unsure."))
                    resetAll();
                }}
              >
                Start fresh
              </button>
            </span>
          </div>
        )}
        {loadStatus === "migrated" && (
          <div className="banner" role="status">
            <span>Welcome to Verve 🌿 Your planner data was upgraded safely — everything you had is still here.</span>
          </div>
        )}
        {saveFailed && loadStatus !== "corrupt" && (
          <div className="banner banner-warn" role="alert">
            <span>Saving failed — this browser may be out of storage or in private mode. Export a backup from Settings to keep your data safe.</span>
          </div>
        )}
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
