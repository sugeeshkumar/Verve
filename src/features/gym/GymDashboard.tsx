"use client";

// GymDashboard — /gym home (prototype). Honest empty states: stats come
// only from real logged data in state.gym; nothing is faked. The 3D
// barbell hero is lazy-loaded so Three.js ships only on Gym routes.
// Starter routines are created only when Sugeesh taps the button.

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid } from "@/lib/store";

const BarbellScene = dynamic(() => import("./BarbellScene"), {
  ssr: false,
  loading: () => (
    <div className="gym-scene" aria-hidden="true">
      <div className="gym-plate-fallback"><span>🏋️</span></div>
    </div>
  ),
});

const STARTERS = [
  { name: "Push", exercises: ["Bench press", "Incline dumbbell press", "Shoulder press", "Triceps pushdown"] },
  { name: "Pull", exercises: ["Deadlift", "Lat pulldown", "Barbell row", "Biceps curl"] },
  { name: "Legs", exercises: ["Squat", "Romanian deadlift", "Leg press", "Calf raise"] },
];

export default function GymDashboard() {
  const { state, patch } = usePlanner();
  const rootRef = useRef<HTMLDivElement>(null);
  const gym = state.gym;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-gym-reveal]", {
        opacity: 0, y: 22, rotateX: 6, transformPerspective: 700,
        duration: 0.75, ease: "power3.out", stagger: 0.09,
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const topSetKg = gym.sessions.reduce<number | null>((best, s) => {
    for (const e of s.entries)
      for (const set of e.sets)
        if (set.done && set.weightKg > 0 && (best === null || set.weightKg > best))
          best = set.weightKg;
    return best;
  }, null);
  const lastSession = [...gym.sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestWeight = [...gym.bodyWeight].sort((a, b) => b.date.localeCompare(a.date))[0];

  const addStarters = () =>
    patch((s) => {
      s.gym.routines = STARTERS.map((r) => ({
        id: uid(),
        name: r.name,
        exercises: r.exercises.map((name) => ({ id: uid(), name, sets: 3, reps: 10 })),
      }));
      return s;
    });

  return (
    <div ref={rootRef}>
      <div className="gym-hero" data-gym-reveal>
        <h1>Train in the grove, {state.settings.name}</h1>
        <p className="gym-sub">
          {gym.sessions.length === 0
            ? "Your dedicated training space — routines, sets, progress, all yours."
            : `${gym.sessions.length} workout${gym.sessions.length === 1 ? "" : "s"} in the book. Keep growing.`}
        </p>
      </div>

      <div data-gym-reveal>
        <BarbellScene topSetKg={topSetKg} />
      </div>

      <div className="gym-grid">
        <div className="gym-card" data-gym-reveal>
          <small>Workouts logged</small>
          <div className="gym-big">{gym.sessions.length}</div>
          <div className="gym-note">
            {lastSession ? `Last: ${lastSession.title} · ${lastSession.date}` : "No workouts yet — the first one is the seed."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Heaviest set</small>
          <div className="gym-big">{topSetKg ? `${topSetKg} kg` : "—"}</div>
          <div className="gym-note">
            {topSetKg ? "Your strongest logged set so far." : "Log a set and your top plate appears here."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Routines</small>
          <div className="gym-big">{gym.routines.length}</div>
          <div className="gym-note">
            {gym.routines.length ? gym.routines.map((r) => r.name).join(" · ") : "No routines yet."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Body weight</small>
          <div className="gym-big">{latestWeight ? `${latestWeight.kg} kg` : "—"}</div>
          <div className="gym-note">
            {latestWeight ? `Logged ${latestWeight.date}` : "Not logged yet — tracking arrives with Progress."}
          </div>
        </div>
      </div>

      <section className="gym-section" data-gym-reveal>
        <h2>Your routines</h2>
        {gym.routines.length === 0 ? (
          <div className="gym-empty">
            <p style={{ marginTop: 0 }}>
              Start with a classic Push / Pull / Legs split, then make it yours.
              The workout logger arrives in the next phase — this prototype is
              for judging the space and the 3D on your phone.
            </p>
            <button className="gym-btn" onClick={addStarters}>
              Add Push / Pull / Legs starters
            </button>
          </div>
        ) : (
          gym.routines.map((r) => (
            <div className="gym-routine" key={r.id}>
              <div>
                <strong>{r.name}</strong>
                <div className="gym-note">
                  {r.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`).join(" · ")}
                </div>
              </div>
              <span aria-hidden="true">🏋️</span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
