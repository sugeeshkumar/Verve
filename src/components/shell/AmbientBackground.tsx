"use client";

// AmbientBackground — "The Breathing Canopy", whole-app edition.
// A fixed, living backdrop behind EVERY page (mounted once in AppShell):
// dappled canopy shadow overhead, breathing time-of-day light, ground
// mist, and a few theme motes (pollen / bubbles / fireflies / snow).
//
// Interactive:
//  · pointer parallax — layers shift at different depths as the
//    finger/mouse moves, easing back to rest;
//  · scroll parallax — canopy drifts slower than the content;
//  · tap anywhere on the background (not on a control) — a ripple rings
//    out and petals loosen and fall (bubbles in water themes, snow in
//    Christmas, firefly glow at night).
//
// Performance: transform/opacity only, one eased rAF loop that pauses
// when the tab is hidden, no layout impact, pointer-events: none.
// prefers-reduced-motion: still backdrop, no parallax, no petals.

import { useEffect, useRef } from "react";
import { usePlanner } from "@/components/planner/PlannerProvider";

// Deterministic mote field (stable across renders/pages).
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 61 + 7) % 96,
  top: 12 + ((i * 37) % 76),
  size: 3 + (i % 4),
  duration: 12 + (i % 7) * 2.4,
  delay: -(i * 1.7),
}));

export default function AmbientBackground() {
  const { theme, lighting } = usePlanner();
  const rootRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const fx = fxRef.current;
    if (!root || !fx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const layers = Array.from(
      root.querySelectorAll<HTMLElement>("[data-depth]"),
    );
    let tx = 0, ty = 0, cx = 0, cy = 0, scroll = 0;
    let raf = 0;
    const t0 = performance.now();

    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      cx += (tx - cx) * 0.045;
      cy += (ty - cy) * 0.045;
      layers.forEach((el, i) => {
        const depth = Number(el.dataset.depth ?? 0);
        const sway = Math.sin(t / (7 + i * 4) + i * 1.7) * depth * 0.22;
        const bob = Math.cos(t / (9 + i * 3) + i) * depth * 0.12;
        const scrollShift = -scroll * depth * 0.004;
        el.style.transform =
          `translate3d(${cx * depth + sway}px, ${cy * depth * 0.6 + bob + scrollShift}px, 0)`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onPointerMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => { scroll = window.scrollY; };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };

    const onPointerDown = (e: PointerEvent) => {
      // Petals are desktop-mouse only: on touch they fired at the start
      // of every scroll and disturbed Sugeesh (2026-12-26).
      if (e.pointerType !== "mouse") return;
      const target = e.target as HTMLElement | null;
      // Controls keep their own feedback; petals are for the background
      // and card surfaces.
      if (target?.closest("button, a, input, textarea, select, label, [role='button']")) return;
      const ripple = document.createElement("span");
      ripple.className = "ambient-ripple";
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      fx.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 1300);
      for (let i = 0; i < 8; i++) {
        const petal = document.createElement("span");
        petal.className = "ambient-petal";
        petal.style.left = `${e.clientX - 26 + Math.random() * 52}px`;
        petal.style.top = `${e.clientY - 16 + Math.random() * 24}px`;
        petal.style.setProperty("--dx", `${Math.random() * 110 - 55}px`);
        petal.style.animationDelay = `${Math.random() * 0.35}s`;
        fx.appendChild(petal);
        window.setTimeout(() => petal.remove(), 3400);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <>
      <div
        ref={rootRef}
        className="ambient"
        data-theme={theme}
        data-lighting={lighting}
        aria-hidden="true"
      >
        <div className="ambient-layer ambient-light" data-depth="14" />
        <div className="ambient-layer ambient-canopy" data-depth="26" />
        <div className="ambient-layer ambient-fog" data-depth="8" />
        {MOTES.map((m, i) => (
          <span
            key={i}
            className="ambient-mote"
            style={{
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: m.size,
              height: m.size,
              animationDuration: `${m.duration}s`,
              animationDelay: `${m.delay}s`,
            }}
          />
        ))}
      </div>
      <div ref={fxRef} className="ambient-fx" data-theme={theme} aria-hidden="true" />
    </>
  );
}
