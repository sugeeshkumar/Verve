"use client";

// widgets.tsx — Phase C (reference): illustrated garden tree, water glass,
// habit tiles and mood check-in, shared by Home and Today so both pages
// speak the same visual language.

import { motion, useReducedMotion } from "framer-motion";
import type { DayEntry, Habit } from "@/lib/store";
import { MOODS } from "@/components/ui/primitives";

export const FLOWERS = ["🌷", "🌼", "🌸", "🌻", "🪻", "🌺", "🌹", "🪷", "🌾", "🍀"];
export const MOOD_LABELS = ["Rough", "Low", "Okay", "Good", "Great"];

/** Illustrated tree whose canopy blooms with today's habits. */
export function GardenTree({
  habits, doneIds,
}: { habits: Habit[]; doneIds: string[] }) {
  const reduce = useReducedMotion();
  const done = habits.filter((h) => doneIds.includes(h.id)).length;
  const ratio = habits.length ? done / habits.length : 0;
  // Deterministic blossom positions across the canopy.
  const blossoms = habits.map((h, i) => {
    const angle = (i / Math.max(1, habits.length)) * Math.PI * 2;
    const radius = 34 + ((i * 37) % 30);
    return {
      id: h.id,
      x: 110 + Math.cos(angle) * radius * 1.25,
      y: 74 + Math.sin(angle) * radius * 0.72,
      done: doneIds.includes(h.id),
      flower: FLOWERS[i % FLOWERS.length],
    };
  });
  return (
    <div className="garden-tree" aria-hidden="true">
      <svg viewBox="0 0 220 168" className="garden-tree-svg">
        <ellipse cx="110" cy="156" rx="92" ry="10" fill="var(--accent-soft)" />
        <path d="M104 156 Q108 118 102 92 L118 92 Q112 118 116 156Z" fill="#7a5230" />
        <path d="M110 104 Q84 88 70 66 M110 98 Q136 82 150 60 M110 92 Q110 64 104 44"
          stroke="#7a5230" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="74" cy="62" r="34" fill="#5da86b" opacity={0.55 + ratio * 0.45} />
        <circle cx="146" cy="58" r="36" fill="#4c9459" opacity={0.55 + ratio * 0.45} />
        <circle cx="110" cy="40" r="38" fill="#6db877" opacity={0.55 + ratio * 0.45} />
        <circle cx="110" cy="78" r="34" fill="#579e63" opacity={0.5 + ratio * 0.5} />
        {blossoms.map((b) =>
          b.done ? (
            <text key={b.id} x={b.x} y={b.y} fontSize="17" textAnchor="middle">
              {b.flower}
            </text>
          ) : (
            <circle key={b.id} cx={b.x} cy={b.y - 5} r="4" fill="#cfe3c8" opacity="0.8" />
          )
        )}
        {[28, 52, 168, 192].map((x, i) => (
          <g key={i}>
            <line x1={x} y1="156" x2={x} y2="142" stroke="#3f7d5a" strokeWidth="3" />
            <circle cx={x} cy="137" r="6" fill={["#f2a7bb", "#f6d98b", "#ffffff", "#f2a7bb"][i]} />
          </g>
        ))}
      </svg>
      <motion.div
        className="garden-tree-caption"
        animate={reduce ? {} : { scale: ratio === 1 && habits.length ? [1, 1.06, 1] : 1 }}
        transition={{ duration: 0.6 }}
      >
        {habits.length === 0
          ? "Plant your first habit 🌱"
          : ratio === 1
            ? "In full bloom 🌸"
            : `${done} of ${habits.length} in bloom`}
      </motion.div>
    </div>
  );
}

/** Illustrated glass of water with ice, bubbles and a wavy surface. */
export function WaterGlass({
  water, goal, onAdd, onRemove,
}: {
  water: number; goal: number;
  onAdd: () => void; onRemove: () => void;
}) {
  const pct = Math.min(100, goal > 0 ? (water / goal) * 100 : 0);
  return (
    <div className="water-widget">
      <div className="water-glass" aria-hidden="true">
        <div className="water-fill" style={{ height: `${pct}%` }}>
          <span className="water-wave" />
          <span className="water-bubble b1" />
          <span className="water-bubble b2" />
          <span className="water-bubble b3" />
          {water > 0 && <span className="water-ice i1" />}
          {water > 2 && <span className="water-ice i2" />}
        </div>
        <span className="water-highlight" />
      </div>
      <div className="water-meta">
        <div className="widget-big">
          {water}
          <span style={{ fontSize: 17, color: "var(--muted)" }}> / {goal} glasses</span>
        </div>
        <div className="small">
          {water >= goal ? "Goal reached — extra sips welcome 💧" : "Every sip counts."}
        </div>
        <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
          <button className="btn" onClick={onAdd}>+ Pour a glass 💧</button>
          <button className="btn ghost" aria-label="Remove one glass" onClick={onRemove}>
            −
          </button>
        </div>
      </div>
    </div>
  );
}

/** Compact habit tiles with XP, flower state and 7-day consistency. */
export function HabitTiles({
  habits, doneIds, consistency, onToggle, popId,
}: {
  habits: Habit[];
  doneIds: string[];
  consistency: Record<string, number>;
  onToggle: (habit: Habit) => void;
  popId?: string | null;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="habit-tiles">
      {habits.map((h, i) => {
        const isDone = doneIds.includes(h.id);
        return (
          <motion.button
            key={h.id}
            className={isDone ? "habit-tile done" : "habit-tile"}
            aria-pressed={isDone}
            aria-label={`${h.name}, +${h.xp} XP${isDone ? ", done" : ""}`}
            onClick={() => onToggle(h)}
            whileTap={reduce ? undefined : { scale: 0.97 }}
          >
            <span className="habit-tile-top">
              <span aria-hidden="true">{h.icon}</span>
              <span className="habit-tile-xp">+{h.xp} XP</span>
            </span>
            <span className="habit-tile-name">{h.name}</span>
            <span className="habit-tile-bottom">
              <span aria-hidden="true">{isDone ? FLOWERS[i % FLOWERS.length] : "🌱"}</span>
              <span className="habit-tile-consistency">
                {consistency[h.id] ?? 0}/7 this week
              </span>
              <span className="tick" aria-hidden="true">{isDone ? "✓" : ""}</span>
            </span>
            {popId === h.id && (
              <motion.span
                className="xp-pop"
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: -14 }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                aria-hidden="true"
              >
                +{h.xp} XP 🌷
              </motion.span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

/** Mood faces with labels, segmented energy meter, 7-day mini history. */
export function MoodCheckin({
  day, history, onMood, onEnergy,
}: {
  day: DayEntry;
  history: { key: string; mood: number | null; energy: number | null }[];
  onMood: (mood: number) => void;
  onEnergy: (energy: number) => void;
}) {
  return (
    <>
      <div className="faces" role="group" aria-label="Mood">
        {MOODS.map((m, i) => (
          <button
            key={m}
            className={day.mood === i + 1 ? "face sel" : "face"}
            aria-label={`Mood ${MOOD_LABELS[i]}`}
            aria-pressed={day.mood === i + 1}
            onClick={() => onMood(i + 1)}
          >
            <span aria-hidden="true">{m}</span>
            <span className="face-label">{MOOD_LABELS[i]}</span>
          </button>
        ))}
      </div>
      <label className="small">Energy</label>
      <div className="energy-meter" role="group" aria-label="Energy">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            aria-label={`Energy ${n} of 5`}
            aria-pressed={day.energy === n}
            className={(day.energy ?? 0) >= n ? "energy-seg on" : "energy-seg"}
            style={{ height: 12 + n * 5 }}
            onClick={() => onEnergy(n)}
          />
        ))}
        <span className="small">{day.energy ? `${day.energy}/5` : "tap to set"}</span>
      </div>
      {history.length > 0 && (
        <>
          <label className="small">Last 7 days</label>
          <div className="mood-strip" aria-label="Mood over the last 7 days">
            {history.map((h) => (
              <span key={h.key} className="mood-strip-day" title={h.key}>
                {h.mood ? MOODS[h.mood - 1] : "·"}
              </span>
            ))}
          </div>
        </>
      )}
    </>
  );
}
