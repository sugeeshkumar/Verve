"use client";

// GymShell — the Gym mini-app's own frame: "the forge" identity (dark
// charcoal steel/brick, ember accent, condensed display type), its own
// navigation (Today · Plan · Library · Progress) and a persistent exit
// back to the Verve hub. Backdrop layers + rising ember particles live
// here so every Gym tab shares the atmosphere; the hub never sees them.
// Data-safety banners are inherited from the kernel.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";
import DataSafetyBanners from "@/components/shell/DataSafetyBanners";

const NAV = [
  { href: "/gym", label: "Today", icon: "🏋️" },
  { href: "/gym/plan", label: "Plan", icon: "🗓️" },
  { href: "/gym/library", label: "Library", icon: "📚" },
  { href: "/gym/progress", label: "Progress", icon: "📈" },
];

/** Slow-rising ember sparks over the forge backdrop. Capped particle
 *  count, pauses when the tab is hidden, fully off for reduced motion. */
function EmberField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0;
    const COUNT = 34;
    type Ember = { x: number; y: number; r: number; vy: number; sway: number; phase: number; a: number };
    let embers: Ember[] = [];
    const spawn = (anywhere: boolean): Ember => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 6,
      r: 0.8 + Math.random() * 1.9,
      vy: 0.18 + Math.random() * 0.5,
      sway: 6 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      a: 0.25 + Math.random() * 0.6,
    });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!embers.length) embers = Array.from({ length: COUNT }, () => spawn(true));
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) { last = now; return; }
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.y -= e.vy * dt;
        e.phase += 0.008 * dt;
        if (e.y < -8) embers[i] = spawn(false);
        const x = e.x + Math.sin(e.phase) * e.sway * 0.14;
        const flicker = 0.75 + 0.25 * Math.sin(e.phase * 3.1);
        ctx.beginPath();
        ctx.arc(x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, ${140 + Math.round(60 * flicker)}, 50, ${(e.a * flicker).toFixed(3)})`;
        ctx.shadowColor = "rgba(255,120,30,.8)";
        ctx.shadowBlur = 6;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="gym-embers" aria-hidden="true" />;
}

export default function GymShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme } = usePlanner();
  const calm = pathname === "/gym/session";

  return (
    <div data-theme={theme} data-app="gym" data-forge={calm ? "calm" : "full"}>
      <div className="gym-backdrop" aria-hidden="true">
        <div className="gym-brick" />
        {/* User-provided abstract red/black wave (public/gym-forge-wave.jpg,
            1200×675, optimised to ~38 KB), blended dim into the forge. */}
        <div className="gym-wave" />
        <div className="gym-spotlight" />
        <div className="gym-floor-glow" />
        <div className="gym-vignette" />
      </div>
      <EmberField />
      <div className="gym-wrap">
        <header className="gym-top">
          <Link href="/" className="gym-exit" aria-label="Back to Verve hub">
            ← Verve
          </Link>
          <span className="gym-brand">GYM · THE FORGE</span>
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
