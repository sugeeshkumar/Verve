// muscles.ts — pure Gym domain logic: muscle groups, exercise→group
// inference, quick-type log parsing, weekly volume, next-muscle and
// day-score. No React/Three imports so node tests can exercise it.
//
// The 3D model (human-muscle-rig, CC BY 4.0 — see NOTICE.md) is one
// skinned mesh; each structure owns a palette UV cell (u = cell/512).
// CELL_CODES maps cell → training group / layer for the glow shader.

import type { GymSession } from "@/lib/store";

export const MUSCLE_GROUPS = [
  "chest", "back", "shoulders", "arms", "core", "glutes", "legs",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms",
  core: "Core", glutes: "Glutes", legs: "Legs",
};

/** Cell codes: 0 unmapped muscle, 1–7 = MUSCLE_GROUPS index+1,
 *  8 bone, 9 connective/tendon, 10 shell (head/hands/feet). */
export const CELL_CODES: readonly number[] = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 2, 2, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 10, 10, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// ── exercise → muscle groups (primary first, then secondaries) ──────
const RULES: [RegExp, MuscleGroup[]][] = [
  [/leg press|squat|leg extension|hack|lunge|step.?up|bulgarian/, ["legs", "glutes"]],
  [/romanian|rdl|deadlift|good morning|hip thrust|glute|kickback/, ["glutes", "legs", "back"]],
  [/hamstring|leg curl|nordic/, ["legs"]],
  [/calf|calves|tibialis/, ["legs"]],
  [/bench|chest|fly|pec|push.?up|dip/, ["chest", "shoulders", "arms"]],
  [/shoulder|overhead|ohp|military|lateral raise|front raise|arnold|upright row|shrug|face pull/, ["shoulders", "arms"]],
  [/tricep|pushdown|skull|close.?grip/, ["arms"]],
  [/bicep|curl|hammer/, ["arms"]],
  [/lat|pull.?up|chin|pulldown|row|t-bar/, ["back", "arms"]],
  [/crunch|sit.?up|plank|abs|core|leg raise|russian|dead bug/, ["core"]],
  [/adductor|abductor/, ["legs", "glutes"]],
];

export function groupsForExercise(name: string): MuscleGroup[] {
  const n = name.toLowerCase();
  for (const [re, groups] of RULES) if (re.test(n)) return groups;
  return [];
}

// ── quick-type log: "leg press 150 x 12 x 3" / "bench 60x8x4" ───────
export interface QuickLog {
  exercise: string;
  weightKg: number;
  reps: number;
  sets: number;
  groups: MuscleGroup[];
}

export function parseQuickLog(input: string): QuickLog | null {
  const m = input.trim().match(
    /^(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s*[x×]\s*(\d+)(?:\s*[x×]\s*(\d+))?$/i
  );
  if (!m) return null;
  const exercise = m[1].trim().replace(/\s+/g, " ");
  if (!exercise || /^\d+$/.test(exercise)) return null;
  let weightKg = parseFloat(m[2]);
  if (m[3] && /^lb/i.test(m[3])) weightKg = Math.round(weightKg * 0.4536 * 10) / 10;
  const reps = parseInt(m[4], 10);
  const sets = m[5] ? parseInt(m[5], 10) : 1;
  if (!(weightKg > 0 && weightKg <= 1000)) return null;
  if (!(reps >= 1 && reps <= 1000)) return null;
  if (!(sets >= 1 && sets <= 20)) return null;
  const titled = exercise.charAt(0).toUpperCase() + exercise.slice(1);
  return { exercise: titled, weightKg, reps, sets, groups: groupsForExercise(exercise) };
}

// ── weekly volume ────────────────────────────────────────────────────
/** Monday (YYYY-MM-DD) of the week containing dateKey. */
export function weekStartKey(dateKey: string): string {
  const d = new Date(dateKey + "T12:00:00");
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function addDaysKey(dateKey: string, n: number): string {
  const d = new Date(dateKey + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Done sets per muscle group in the week containing todayKey.
 *  Primary group counts 1/set, secondaries 0.5/set. */
export function weeklySets(
  sessions: GymSession[], todayKey: string
): Record<MuscleGroup, number> {
  const start = weekStartKey(todayKey);
  const end = addDaysKey(start, 7);
  const out = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>;
  for (const s of sessions) {
    if (s.date < start || s.date >= end) continue;
    for (const e of s.entries) {
      const groups = groupsForExercise(e.exercise);
      const done = e.sets.filter((x) => x.done).length;
      groups.forEach((g, i) => { out[g] += done * (i === 0 ? 1 : 0.5); });
    }
  }
  return out;
}

/** Glow intensity 0..1 per group: ~12 primary sets/week = full ember. */
export function glowFor(sets: Record<MuscleGroup, number>): Record<MuscleGroup, number> {
  return Object.fromEntries(
    MUSCLE_GROUPS.map((g) => [g, Math.min(1, sets[g] / 12)])
  ) as Record<MuscleGroup, number>;
}

const NEXT_PRIORITY: MuscleGroup[] = ["legs", "back", "chest", "shoulders", "glutes", "arms", "core"];

/** Least-trained group this week (priority order breaks ties). */
export function nextMuscle(sets: Record<MuscleGroup, number>): MuscleGroup {
  return [...NEXT_PRIORITY].sort((a, b) => sets[a] - sets[b])[0];
}

/** Dominant trained group per day Mon..Sun of this week (null = none). */
export function weekByBody(
  sessions: GymSession[], todayKey: string
): (MuscleGroup | null)[] {
  const start = weekStartKey(todayKey);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDaysKey(start, i);
    const counts = new Map<MuscleGroup, number>();
    for (const s of sessions.filter((x) => x.date === day))
      for (const e of s.entries) {
        const [primary] = groupsForExercise(e.exercise);
        if (primary)
          counts.set(primary, (counts.get(primary) ?? 0) + e.sets.filter((x) => x.done).length);
      }
    let best: MuscleGroup | null = null;
    for (const [g, n] of counts) if (!best || n > (counts.get(best) ?? 0)) best = g;
    return best;
  });
}

// ── day score (0–100): training 40 · water 20 · sleep 20 · habits 20 ─
export function dayScore(input: {
  setsToday: number;
  water: number; waterGoal: number;
  sleepMinutes: number | null;
  habitsDone: number; habitsTotal: number;
}): number {
  const training = Math.min(1, input.setsToday / 12) * 40;
  const water = input.waterGoal > 0 ? Math.min(1, input.water / input.waterGoal) * 20 : 0;
  const sleep = input.sleepMinutes ? Math.min(1, input.sleepMinutes / 480) * 20 : 0;
  const habits = input.habitsTotal > 0 ? (input.habitsDone / input.habitsTotal) * 20 : 0;
  return Math.round(training + water + sleep + habits);
}

export function setsOnDay(sessions: GymSession[], dateKey: string): number {
  return sessions
    .filter((s) => s.date === dateKey)
    .reduce((n, s) => n + s.entries.reduce((m, e) => m + e.sets.filter((x) => x.done).length, 0), 0);
}
