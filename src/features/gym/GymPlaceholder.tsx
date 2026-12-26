"use client";

// Honest placeholder for Gym sections that arrive in later phases
// (Plan/Library G2, Progress G4). No fake data, no dead buttons.

export default function GymPlaceholder({
  title, phase, blurb,
}: { title: string; phase: string; blurb: string }) {
  return (
    <div>
      <div className="gym-hero">
        <h1>{title}</h1>
        <p className="gym-sub">Coming in {phase} of the Gym build.</p>
      </div>
      <div className="gym-empty">
        <p style={{ margin: 0 }}>{blurb}</p>
      </div>
    </div>
  );
}
