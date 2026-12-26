"use client";

// homeMotion.ts — GSAP prototype, Home only (Sugeesh's animation trial).
//
// GSAP owns: hero-text choreography, widget scroll-reveals, drifting
// leaves/fireflies in the landscape, week-bar + mini-shelf entrances, and
// micro-pops when water is poured / a habit blooms / XP lands.
// Framer-motion keeps: hero scroll parallax and the scene crossfade.
// CSS keeps: ambient scene life (clouds, stars, koi…), water fill height,
// wave/bubbles. Nothing animates the same property twice.
//
// Reduced motion: matchMedia gate — no GSAP motion at all, elements stay
// in their natural (visible) state. Entrance plays in full on the first
// Home visit of a session; returning to Home gets a quicker, subtler pass.

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

let entrancePlayed = false;

export interface HomeMotionSignals {
  /** Increments each time a glass is poured or removed on Home. */
  waterNonce: number;
  /** Increments each time a habit is completed (not un-completed) on Home. */
  bloomNonce: number;
  /** Total XP — pops the hero XP pill when it rises. */
  xp: number;
}

export function useHomeMotion(
  rootRef: RefObject<HTMLElement | null>,
  signals: HomeMotionSignals
) {
  const { waterNonce, bloomNonce, xp } = signals;

  // ── entrance, scroll reveals, ambient drift ──────────────────────────
  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    gsap.registerPlugin(ScrollTrigger);

    const returning = entrancePlayed;
    entrancePlayed = true;

    const mm = gsap.matchMedia();
    mm.add(
      {
        reduce: "(prefers-reduced-motion: reduce)",
        hoverable: "(hover: hover) and (pointer: fine)",
      },
      (context) => {
        const { reduce, hoverable } = context.conditions as {
          reduce: boolean;
          hoverable: boolean;
        };
        if (reduce) return; // stillness, fully honoured

        // NOTE: no nested gsap.context here — a context created inside
        // the matchMedia context makes mm.revert() recurse forever in
        // getTweens (RangeError: Maximum call stack size exceeded) on
        // client-side navigation away from Home. The matchMedia context
        // already records/reverts everything created in this callback;
        // q() scopes selectors to the Home root.
        const q = gsap.utils.selector(root);
        {
          // Hero text choreography (framer keeps the scroll parallax).
          gsap.from(q("[data-home-hero]"), {
            y: returning ? 8 : 20,
            autoAlpha: 0,
            duration: returning ? 0.35 : 0.7,
            ease: "power3.out",
            stagger: returning ? 0.03 : 0.1,
            clearProps: "transform,opacity,visibility",
          });
          gsap.from(q(".hero-meta .pill"), {
            scale: 0.9,
            autoAlpha: 0,
            duration: 0.45,
            delay: returning ? 0.05 : 0.42,
            ease: "back.out(2)",
            stagger: 0.07,
            clearProps: "transform,opacity,visibility",
          });

          // Widgets rise in as they enter — above-fold ones form the
          // second half of the entrance choreography.
          gsap.set(q("[data-home-reveal]"), { y: returning ? 10 : 26, autoAlpha: 0 });
          ScrollTrigger.batch(q("[data-home-reveal]"), {
            start: "top 94%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                y: 0,
                autoAlpha: 1,
                duration: returning ? 0.35 : 0.65,
                ease: "power3.out",
                stagger: 0.07,
                overwrite: true,
                clearProps: "transform,opacity,visibility",
              }),
          });

          // Week bars grow from the left when the week card arrives.
          gsap.from(q(".daycell .bar > div"), {
            scaleX: 0,
            transformOrigin: "left center",
            duration: 0.7,
            ease: "power3.out",
            stagger: 0.06,
            scrollTrigger: { trigger: q(".daycell")[0], start: "top 92%", once: true },
            clearProps: "transform",
          });

          // Mini bookshelf spines settle onto the plank one by one
          // (only when he has books — no shelf, no trigger, no warnings).
          if (root.querySelector(".mini-shelf")) gsap.from(q(".mini-spine"), {
            y: 10,
            autoAlpha: 0,
            duration: 0.45,
            ease: "power2.out",
            stagger: 0.045,
            scrollTrigger: { trigger: q(".mini-shelf")[0], start: "top 94%", once: true },
            clearProps: "transform,opacity,visibility",
          });

          // Drifting leaves by day, fireflies by night (rendered by
          // HomeView per lighting). Transform/opacity only; paused while
          // the hero is off-screen so the phone isn't animating unseen work.
          const drift = gsap.utils.toArray<HTMLElement>(q(".home-drift span")).map(
            (el, i) =>
              gsap.to(el, {
                x: i % 2 ? -16 - i * 3 : 14 + i * 3,
                y: i % 3 ? 10 : -12,
                rotation: i % 2 ? -24 : 24,
                autoAlpha: 0.35,
                duration: 4.5 + i * 0.9,
                ease: "sine.inOut",
                yoyo: true,
                repeat: -1,
              })
          );
          if (drift.length) {
            ScrollTrigger.create({
              trigger: q(".hero-home")[0],
              start: "top bottom",
              end: "bottom top",
              onToggle: (self) =>
                drift.forEach((t) => (self.isActive ? t.resume() : t.pause())),
            });
          }

          // Snapshot widgets lift on hover — pointer devices only, never touch.
          if (hoverable) {
            gsap.utils.toArray<HTMLElement>(q("a.card.widget")).forEach((el) => {
              const lift = () =>
                gsap.to(el, { y: -3, duration: 0.3, ease: "power2.out" });
              const settle = () =>
                gsap.to(el, { y: 0, duration: 0.35, ease: "power2.out" });
              el.addEventListener("mouseenter", lift);
              el.addEventListener("mouseleave", settle);
              context.add(() => {
                el.removeEventListener("mouseenter", lift);
                el.removeEventListener("mouseleave", settle);
              });
            });
          }
        }
      }
    );

    return () => mm.revert();
    // Mount-only: choreography is set up once per Home visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── micro-interactions on logging ─────────────────────────────────────
  const prev = useRef({ waterNonce, bloomNonce, xp });
  useEffect(() => {
    const root = rootRef.current;
    const before = prev.current;
    prev.current = { waterNonce, bloomNonce, xp };
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const q = gsap.utils.selector(root);

    if (waterNonce !== before.waterNonce) {
      // Pour feel: glass wobbles, count pops. Fill height stays CSS-owned.
      gsap.fromTo(
        q(".water-glass"),
        { rotation: -1.6 },
        {
          rotation: 0,
          duration: 0.55,
          ease: "elastic.out(1, 0.45)",
          transformOrigin: "50% 100%",
          clearProps: "transform",
        }
      );
      gsap.fromTo(
        q(".water-meta .widget-big"),
        { scale: 1.07 },
        { scale: 1, duration: 0.4, ease: "back.out(2.5)", clearProps: "transform" }
      );
    }

    if (bloomNonce !== before.bloomNonce) {
      // Garden answers: tree breathes, blossoms pop in sequence.
      gsap.fromTo(
        q(".garden-tree-svg"),
        { scale: 1 },
        {
          scale: 1.025,
          duration: 0.28,
          yoyo: true,
          repeat: 1,
          ease: "sine.inOut",
          transformOrigin: "50% 100%",
          clearProps: "transform",
        }
      );
      gsap.fromTo(
        q(".garden-tree-svg text"),
        { scale: 0.4 },
        {
          scale: 1,
          duration: 0.5,
          ease: "back.out(2.2)",
          stagger: 0.05,
          clearProps: "transform",
        }
      );
    }

    if (xp > before.xp) {
      gsap.fromTo(
        q(".hero-meta .pill"),
        { scale: 1 },
        {
          scale: 1.06,
          duration: 0.22,
          yoyo: true,
          repeat: 1,
          ease: "sine.inOut",
          stagger: 0.04,
          clearProps: "transform",
        }
      );
    }
  }, [rootRef, waterNonce, bloomNonce, xp]);
}
