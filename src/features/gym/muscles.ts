// muscles.ts — pure Gym domain logic: muscle groups, exercise→group
// inference, quick-type log parsing, weekly volume, next-muscle,
// recovery body map and day-score. No React imports so node tests can
// exercise it. The 2D body map (BodyMap.tsx) is original artwork.

import type { GymActiveSession, GymCustomExercise, GymRoutine, GymSession, GymSessionEntry, GymSetLog } from "@/lib/store";
import { matchLibraryExercise } from "./library.ts";
import { displayToKg, fmtWeight, type WeightUnit } from "./units.ts";

export const MUSCLE_GROUPS = [
  "chest", "back", "shoulders", "arms", "core", "glutes", "legs",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

/** Working sets count toward stats; warm-up sets (W) never do. */
export const isWorkingSet = (s: GymSetLog) => s.done && !s.warmup;
export const workingSets = (sets: GymSetLog[]) => sets.filter(isWorkingSet);

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms",
  core: "Core", glutes: "Glutes", legs: "Legs",
};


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

const isGroup = (g: string): g is MuscleGroup =>
  (MUSCLE_GROUPS as readonly string[]).includes(g);

/** Library catalogue/custom match first, keyword rules as fallback. */
export function groupsForExercise(
  name: string, customs: GymCustomExercise[] = []
): MuscleGroup[] {
  const hit = matchLibraryExercise(name, customs);
  if (hit)
    return [hit.primary, ...hit.secondary].filter(isGroup);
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

/** Bare weights use the settings unit; an explicit kg/lb suffix wins. */
export function parseQuickLog(
  input: string, defaultUnit: WeightUnit = "kg"
): QuickLog | null {
  const m = input.trim().match(
    /^(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s*[x×]\s*(\d+)(?:\s*[x×]\s*(\d+))?$/i
  );
  if (!m) return null;
  const exercise = m[1].trim().replace(/\s+/g, " ");
  if (!exercise || /^\d+$/.test(exercise)) return null;
  const unit: WeightUnit = m[3]
    ? (/^lb/i.test(m[3]) ? "lb" : "kg")
    : defaultUnit;
  const weightKg = displayToKg(parseFloat(m[2]), unit);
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
  sessions: GymSession[], todayKey: string, customs: GymCustomExercise[] = []
): Record<MuscleGroup, number> {
  const start = weekStartKey(todayKey);
  const end = addDaysKey(start, 7);
  const out = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>;
  for (const s of sessions) {
    if (s.date < start || s.date >= end) continue;
    for (const e of s.entries) {
      const groups = groupsForExercise(e.exercise, customs);
      const done = workingSets(e.sets).length;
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
  sessions: GymSession[], todayKey: string, customs: GymCustomExercise[] = []
): (MuscleGroup | null)[] {
  const start = weekStartKey(todayKey);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDaysKey(start, i);
    const counts = new Map<MuscleGroup, number>();
    for (const s of sessions.filter((x) => x.date === day))
      for (const e of s.entries) {
        const [primary] = groupsForExercise(e.exercise, customs);
        if (primary)
          counts.set(primary, (counts.get(primary) ?? 0) + workingSets(e.sets).length);
      }
    let best: MuscleGroup | null = null;
    for (const [g, n] of counts) if (!best || n > (counts.get(best) ?? 0)) best = g;
    return best;
  });
}

/** Week-strip label for each trained day Mon..Sun (null = not trained,
 *  so the caller can show the planned routine or Rest instead).
 *  A day done from one routine is labelled with that routine's name —
 *  "Circuit", not whichever muscle happened to dominate. Days with
 *  several routines or no routine fall back to "Full body" when 4+
 *  primary groups were trained, else the dominant group. */
export function weekDayLabels(
  sessions: GymSession[], routines: GymRoutine[], todayKey: string,
  customs: GymCustomExercise[] = []
): (string | null)[] {
  const start = weekStartKey(todayKey);
  const routineName = new Map(routines.map((r) => [r.id, r.name]));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDaysKey(start, i);
    const counts = new Map<MuscleGroup, number>();
    const names = new Set<string>();
    let trained = false;
    for (const s of sessions.filter((x) => x.date === day)) {
      let sessionSets = 0;
      for (const e of s.entries) {
        const done = workingSets(e.sets).length;
        sessionSets += done;
        const [primary] = groupsForExercise(e.exercise, customs);
        if (primary && done > 0)
          counts.set(primary, (counts.get(primary) ?? 0) + done);
      }
      if (sessionSets > 0) {
        trained = true;
        const name = s.routineId ? routineName.get(s.routineId) : undefined;
        if (name) names.add(name.replace(/^Day \d+ · /, ""));
      }
    }
    if (!trained) return null;
    if (names.size === 1) return [...names][0];
    if (counts.size >= 4) return "Full body";
    let best: MuscleGroup | null = null;
    for (const [g, n] of counts) if (!best || n > (counts.get(best) ?? 0)) best = g;
    return best ? GROUP_LABEL[best] : "Workout";
  });
}

// ── day score (0–100): training 40 · water 20 · sleep 20 · habits 20 ─
export function dayScore(input: {
  setsToday: number;
  water: number; waterGoal: number;
  sleepMinutes: number | null;
  habitsDone: number; habitsTotal: number;
  cardioMinutes?: number; // 60 min cardio = full training portion
}): number {
  const training = Math.min(1,
    input.setsToday / 12 + (input.cardioMinutes ?? 0) / 60) * 40;
  const water = input.waterGoal > 0 ? Math.min(1, input.water / input.waterGoal) * 20 : 0;
  const sleep = input.sleepMinutes ? Math.min(1, input.sleepMinutes / 480) * 20 : 0;
  const habits = input.habitsTotal > 0 ? (input.habitsDone / input.habitsTotal) * 20 : 0;
  return Math.round(training + water + sleep + habits);
}

export function setsOnDay(sessions: GymSession[], dateKey: string): number {
  return sessions
    .filter((s) => s.date === dateKey)
    .reduce((n, s) => n + s.entries.reduce((m, e) => m + workingSets(e.sets).length, 0), 0);
}

// ── log removal / restore (undo + delete) ────────────────────────────

export interface RemovedEntry {
  session: GymSession; // snapshot of the session the entry came from
  entry: GymSessionEntry;
  entryIndex: number;
}

const cloneEntry = (e: GymSessionEntry): GymSessionEntry => ({
  exercise: e.exercise,
  ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
  sets: e.sets.map((s) => ({ ...s })),
});

const sameEntry = (a: GymSessionEntry, b: GymSessionEntry) =>
  a.exercise === b.exercise &&
  a.sets.length === b.sets.length &&
  a.sets.every((s, i) =>
    s.reps === b.sets[i].reps && s.weightKg === b.sets[i].weightKg && s.done === b.sets[i].done && Boolean(s.warmup) === Boolean(b.sets[i].warmup));

/** Remove the entry at entryIndex from a session; drops the session if
 *  it becomes empty. Returns the removed snapshot for undo/restore. */
export function removeEntryAt(
  sessions: GymSession[], sessionId: string, entryIndex: number
): { sessions: GymSession[]; removed: RemovedEntry | null } {
  const session = sessions.find((s) => s.id === sessionId);
  if (!session || entryIndex < 0 || entryIndex >= session.entries.length)
    return { sessions, removed: null };
  const removed: RemovedEntry = {
    session: { ...session, entries: session.entries.map(cloneEntry) },
    entry: cloneEntry(session.entries[entryIndex]),
    entryIndex,
  };
  const next = sessions
    .map((s) => s.id !== sessionId ? s
      : { ...s, entries: s.entries.filter((_, i) => i !== entryIndex) })
    .filter((s) => s.entries.length > 0);
  return { sessions: next, removed };
}

/** Remove the most recent entry matching `entry` in a session (undo of
 *  a quick log, robust to other entries being deleted in between). */
export function removeMatchingEntry(
  sessions: GymSession[], sessionId: string, entry: GymSessionEntry
): { sessions: GymSession[]; removed: RemovedEntry | null } {
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) return { sessions, removed: null };
  for (let i = session.entries.length - 1; i >= 0; i--)
    if (sameEntry(session.entries[i], entry))
      return removeEntryAt(sessions, sessionId, i);
  return { sessions, removed: null };
}

/** Put a removed entry back at its original position, recreating the
 *  session if it was dropped when it became empty. */
export function restoreEntry(
  sessions: GymSession[], removed: RemovedEntry
): GymSession[] {
  const existing = sessions.find((s) => s.id === removed.session.id);
  if (!existing)
    return [...sessions, { ...removed.session, entries: [cloneEntry(removed.entry)] }];
  return sessions.map((s) => {
    if (s.id !== removed.session.id) return s;
    const entries = [...s.entries];
    entries.splice(Math.min(removed.entryIndex, entries.length), 0, cloneEntry(removed.entry));
    return { ...s, entries };
  });
}

/** "60 kg × 8 × 4" when uniform, else a compact summary.
 *  Display unit only — stored weightKg is canonical. */
export function entrySummary(
  entry: GymSessionEntry, unit: WeightUnit = "kg"
): string {
  const done = workingSets(entry.sets);
  const warm = entry.sets.filter((s) => s.done && s.warmup).length;
  const suffix = warm ? ` (+${warm} warm-up)` : "";
  if (done.length === 0) return warm ? `${warm} warm-up set${warm === 1 ? "" : "s"}` : "no sets";
  const uniform = done.every((s) => s.reps === done[0].reps && s.weightKg === done[0].weightKg);
  if (uniform) {
    const w = done[0].weightKg > 0 ? `${fmtWeight(done[0].weightKg, unit)} × ` : "";
    return `${w}${done[0].reps} × ${done.length}${suffix}`;
  }
  const top = Math.max(...done.map((s) => s.weightKg));
  return (top > 0 ? `${done.length} sets · top ${fmtWeight(top, unit)}` : `${done.length} sets`) + suffix;
}

// ── G5 forge hero stats ──────────────────────────────────────────────

/** Whole-body-lit completion: mean glow across groups, 0–100.
 *  A group at 12+ weekly sets is fully lit (see glowFor). */
export function bodyLitPercent(sets: Record<MuscleGroup, number>): number {
  const glow = glowFor(sets);
  const mean = MUSCLE_GROUPS.reduce((a, g) => a + glow[g], 0) / MUSCLE_GROUPS.length;
  return Math.round(mean * 100);
}

/** Groups with at least one weighted set this week. */
export function litGroupCount(sets: Record<MuscleGroup, number>): number {
  return MUSCLE_GROUPS.filter((g) => sets[g] > 0).length;
}

/** Entries that count toward a routine's checklist today: only sets
 *  logged today in sessions belonging to that routine
 *  (session.routineId === routineId), plus the in-progress active
 *  session when it is that routine. Quick-log, freestyle and
 *  other-routine sessions never tick this routine — even when the
 *  exercise name matches (e.g. Cable Push Down done in today's
 *  Circuit must not tick tomorrow's Push 1). Consistent even when
 *  the routine is today's assigned workout: quick-logging the same
 *  exercise does not tick it; start the workout to tick it. */
export function routineEntriesToday(
  sessions: GymSession[],
  activeSession: GymActiveSession | undefined,
  routineId: string,
  todayKey: string
): GymSessionEntry[] {
  const entries = sessions
    .filter((s) => s.date === todayKey && s.routineId === routineId)
    .flatMap((s) => s.entries);
  if (activeSession?.routineId === routineId) {
    entries.push(...activeSession.entries
      .filter((e) => !e.skipped)
      .map((e) => ({ exercise: e.exercise, sets: e.sets,
        ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}) })));
  }
  return entries;
}

/** Checklist tick for one routine exercise: target working sets done
 *  in routineEntriesToday (warm-ups never tick). */
export function routineExerciseDone(
  exercise: { name: string; sets: number },
  routineEntries: GymSessionEntry[]
): boolean {
  if (exercise.sets <= 0) return false;
  const logged = routineEntries
    .filter((e) => e.exercise.toLowerCase() === exercise.name.toLowerCase())
    .reduce((n, e) => n + workingSets(e.sets).length, 0);
  return logged >= exercise.sets;
}

/** Sets left in a routine: planned target sets minus done sets in
 *  routineEntriesToday under matching exercise names
 *  (case-insensitive). Extra logged sets on an exercise don't eat
 *  other exercises' targets. */
export function setsLeftToday(
  routineExercises: { name: string; sets: number }[],
  todaysEntries: GymSessionEntry[]
): { planned: number; done: number; left: number } {
  let planned = 0, done = 0;
  for (const ex of routineExercises) {
    planned += ex.sets;
    const logged = todaysEntries
      .filter((e) => e.exercise.toLowerCase() === ex.name.toLowerCase())
      .reduce((n, e) => n + workingSets(e.sets).length, 0);
    done += Math.min(logged, ex.sets);
  }
  return { planned, done, left: Math.max(0, planned - done) };
}

/** Plain copy for sets-left status. A routine with no exercises/target
 *  sets is never "complete" — it needs exercises added in Plan. */
export function setsLeftCopy(
  sl: { planned: number; done: number; left: number }, routineName: string
): string {
  if (sl.planned === 0) return "No exercises yet — add some in Plan";
  if (sl.left === 0) return `All ${sl.planned} sets done — ${routineName} complete 🔥`;
  return `${sl.left} set${sl.left === 1 ? "" : "s"} left · ${sl.done}/${sl.planned} done`;
}

// ── editing past set numbers ─────────────────────────────────────────
/** Validate edited sets: ≥1 set, reps 1..1000, weight 0..1000 kg
 *  (0 = bodyweight). Returns cleaned sets or an error message. */
export function validateEditedSets(
  sets: GymSetLog[]
): { ok: true; sets: GymSetLog[] } | { ok: false; error: string } {
  if (!sets.length) return { ok: false, error: "Keep at least one set — or delete the entry." };
  if (sets.length > 20) return { ok: false, error: "At most 20 sets per exercise." };
  const clean: GymSetLog[] = [];
  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    if (!Number.isFinite(s.reps) || s.reps < 1 || s.reps > 1000)
      return { ok: false, error: `Set ${i + 1}: reps must be 1–1000.` };
    if (!Number.isFinite(s.weightKg) || s.weightKg < 0 || s.weightKg > 1000)
      return { ok: false, error: `Set ${i + 1}: weight must be 0–1000 kg.` };
    clean.push({
      reps: Math.round(s.reps),
      weightKg: Math.round(s.weightKg * 100) / 100,
      done: s.done !== false,
      ...(s.warmup ? { warmup: true } : {}),
    });
  }
  return { ok: true, sets: clean };
}

/** Replace one entry's sets. Derived stats (PRs/charts/glow/score)
 *  recompute from sessions, so they follow automatically. Returns the
 *  previous entry for an Undo affordance. */
export function editEntrySets(
  sessions: GymSession[], sessionId: string, entryIndex: number,
  sets: GymSetLog[]
): { sessions: GymSession[]; previous: GymSessionEntry | null } {
  const v = validateEditedSets(sets);
  if (!v.ok) return { sessions, previous: null };
  let previous: GymSessionEntry | null = null;
  const next = sessions.map((s) => {
    if (s.id !== sessionId || !s.entries[entryIndex]) return s;
    previous = cloneEntry(s.entries[entryIndex]);
    const entries = s.entries.map((e, i) =>
      i === entryIndex ? { ...cloneEntry(e), sets: v.sets } : e);
    return { ...s, entries };
  });
  return { sessions: previous ? next : sessions, previous };
}
