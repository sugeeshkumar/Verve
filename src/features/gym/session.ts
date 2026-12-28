// session.ts — G3 workout logger domain logic: start/finish/discard an
// active session, last-performance lookup + prefill, volume/PR summary,
// rest-timer math. Pure (no React) so node tests can exercise it.
// Functions that take `gym` mutate it — call inside patch().

import type {
  GymActiveEntry, GymActiveSession, GymCustomExercise, GymRoutine,
  GymSession, GymSessionEntry, GymSetLog, GymState,
} from "@/lib/store";
import { groupsForExercise, type MuscleGroup } from "./muscles.ts";
import { fmtWeight, type WeightUnit } from "./units.ts";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export interface LastPerformance {
  date: string;
  sets: GymSetLog[]; // done sets only
  topWeightKg: number;
  summary: string; // "60 kg × 8, 8, 7"
}

/** Most recent logged performance of an exercise (by library id when
 *  known, else normalised name). Done sets only. */
export function lastPerformance(
  sessions: GymSession[], exercise: string, exerciseId?: string,
  unit: WeightUnit = "kg"
): LastPerformance | null {
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date));
  for (const s of sorted) {
    for (let i = s.entries.length - 1; i >= 0; i--) {
      const e = s.entries[i];
      const match = exerciseId && e.exerciseId
        ? e.exerciseId === exerciseId
        : norm(e.exercise) === norm(exercise);
      if (!match) continue;
      const sets = e.sets.filter((x) => x.done && !x.warmup);
      if (!sets.length) continue;
      const top = Math.max(...sets.map((x) => x.weightKg));
      return {
        date: s.date, sets, topWeightKg: top,
        summary: top > 0
          ? `${fmtWeight(top, unit)} × ${sets.map((x) => x.reps).join(", ")}`
          : `${sets.map((x) => x.reps).join(", ")} reps`,
      };
    }
  }
  return null;
}

/** Prefilled set rows for an exercise: target count, weight/reps from
 *  last time per set index (falling back to the last set), reps target
 *  wins over last reps when set. */
export function prefillSets(
  targetSets: number, targetReps: number, last: LastPerformance | null
): GymSetLog[] {
  return Array.from({ length: Math.max(1, targetSets) }, (_, i) => {
    const from = last?.sets[Math.min(i, last.sets.length - 1)];
    return {
      weightKg: from?.weightKg ?? 0,
      reps: targetReps > 0 ? targetReps : (from?.reps ?? 0),
      done: false,
    };
  });
}

export function startSessionFromRoutine(
  gym: GymState, routine: GymRoutine, dateKey: string, nowMs: number,
  makeId: () => string
): GymActiveSession {
  const active: GymActiveSession = {
    id: makeId(), title: routine.name, routineId: routine.id,
    date: dateKey, startedAt: nowMs,
    entries: routine.exercises.map((e) => ({
      id: makeId(), exercise: e.name,
      ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
      ...(e.note ? { note: e.note } : {}),
      targetSets: e.sets, targetReps: e.reps,
      sets: prefillSets(e.sets, e.reps,
        lastPerformance(gym.sessions, e.name, e.exerciseId)),
    })),
  };
  gym.activeSession = active;
  return active;
}

export function startFreestyleSession(
  gym: GymState, dateKey: string, nowMs: number, makeId: () => string
): GymActiveSession {
  const active: GymActiveSession = {
    id: makeId(), title: "Freestyle workout",
    date: dateKey, startedAt: nowMs, entries: [],
  };
  gym.activeSession = active;
  return active;
}

export function addExerciseToActive(
  active: GymActiveSession, sessions: GymSession[],
  exercise: string, exerciseId: string | undefined, makeId: () => string
): GymActiveEntry {
  const entry: GymActiveEntry = {
    id: makeId(), exercise,
    ...(exerciseId ? { exerciseId } : {}),
    targetSets: 3, targetReps: 0,
    sets: prefillSets(3, 0, lastPerformance(sessions, exercise, exerciseId)),
  };
  active.entries.push(entry);
  return entry;
}

// ── rest timer (timestamp-based: backgrounding can't drift it) ──────
export function startRest(active: GymActiveSession, seconds: number, nowMs: number) {
  const total = Math.min(3600, Math.max(5, Math.round(seconds)));
  active.restTotalSeconds = total;
  active.restEndsAt = nowMs + total * 1000;
}
export function adjustRest(active: GymActiveSession, deltaSeconds: number, nowMs: number) {
  if (!active.restEndsAt) return;
  active.restEndsAt = Math.max(nowMs, active.restEndsAt + deltaSeconds * 1000);
  active.restTotalSeconds = Math.max(
    5, (active.restTotalSeconds ?? 90) + deltaSeconds);
}
export function clearRest(active: GymActiveSession) {
  delete active.restEndsAt;
  delete active.restTotalSeconds;
}
/** Seconds left, ceil'd for display; 0 when no timer / expired. */
export function restRemainingSeconds(
  active: Pick<GymActiveSession, "restEndsAt">, nowMs: number
): number {
  if (!active.restEndsAt) return 0;
  return Math.max(0, Math.ceil((active.restEndsAt - nowMs) / 1000));
}

// ── summary / finish ─────────────────────────────────────────────────
export interface SessionSummary {
  doneSets: number;
  totalSets: number;
  volumeKg: number; // Σ weight × reps over done sets
  durationMin: number;
  musclesLit: MuscleGroup[];
  prs: { exercise: string; weightKg: number; previousKg: number }[];
}

export function activeCounts(active: GymActiveSession) {
  let done = 0, total = 0;
  for (const e of active.entries) {
    if (e.skipped) continue;
    total += e.sets.filter((s) => !s.warmup).length;
    done += e.sets.filter((s) => s.done && !s.warmup).length;
  }
  return { done, total };
}

/** Top done weight per exercise in a set of entries. */
function topWeights(entries: GymSessionEntry[]): Map<string, { name: string; kg: number }> {
  const out = new Map<string, { name: string; kg: number }>();
  for (const e of entries) {
    const key = e.exerciseId ?? norm(e.exercise);
    for (const s of e.sets)
      if (s.done && !s.warmup && s.weightKg > (out.get(key)?.kg ?? 0))
        out.set(key, { name: e.exercise, kg: s.weightKg });
  }
  return out;
}

/** PRs in `entries` vs all prior sessions: top weight strictly beats
 *  the previous best (first-ever logging is not a PR). */
export function detectPRs(
  priorSessions: GymSession[], entries: GymSessionEntry[]
): SessionSummary["prs"] {
  const before = new Map<string, number>();
  for (const s of priorSessions)
    for (const [k, v] of topWeights(s.entries))
      before.set(k, Math.max(before.get(k) ?? 0, v.kg));
  const prs: SessionSummary["prs"] = [];
  for (const [k, v] of topWeights(entries)) {
    const prev = before.get(k) ?? 0;
    if (prev > 0 && v.kg > prev)
      prs.push({ exercise: v.name, weightKg: v.kg, previousKg: prev });
  }
  return prs;
}

export function summarizeActive(
  gym: GymState, active: GymActiveSession, nowMs: number
): SessionSummary {
  const entries = finishedEntries(active);
  const { done, total } = activeCounts(active);
  const lit = new Set<MuscleGroup>();
  for (const e of entries) {
    if (!e.sets.some((s) => s.done && !s.warmup)) continue;
    const [primary] = groupsForExercise(e.exercise, gym.customExercises);
    if (primary) lit.add(primary);
  }
  return {
    doneSets: done, totalSets: total,
    volumeKg: Math.round(entries.reduce(
      (n, e) => n + e.sets.filter((s) => !s.warmup).reduce((m, s) => m + s.weightKg * s.reps, 0), 0)),
    durationMin: Math.max(1, Math.round((nowMs - active.startedAt) / 60000)),
    musclesLit: [...lit],
    prs: detectPRs(gym.sessions, entries),
  };
}

/** Entries as they will be committed: done sets only, skipped and
 *  untouched exercises dropped. */
export function finishedEntries(active: GymActiveSession): GymSessionEntry[] {
  return active.entries
    .filter((e) => !e.skipped)
    .map((e) => ({
      exercise: e.exercise,
      ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
      sets: e.sets.filter((s) => s.done).map((s) => ({ ...s })), // warm-ups kept in history, excluded from stats
    }))
    .filter((e) => e.sets.length > 0);
}

/** Commit the active session into history and clear it. Advances the
 *  rotation pointer past the routine trained. Returns null (and keeps
 *  the active session) when nothing was ticked done. Mutates gym. */
export function finishActiveSession(
  gym: GymState, nowMs: number, makeId: () => string
): { session: GymSession; summary: SessionSummary } | null {
  const active = gym.activeSession;
  if (!active) return null;
  const entries = finishedEntries(active);
  if (!entries.some((e) => e.sets.some((s) => !s.warmup))) return null;
  const summary = summarizeActive(gym, active, nowMs);
  const session: GymSession = {
    id: makeId(), date: active.date, title: active.title,
    ...(active.routineId ? { routineId: active.routineId } : {}),
    entries, durationMin: summary.durationMin,
  };
  gym.sessions.push(session);
  if (active.routineId) {
    const i = gym.routines.findIndex((r) => r.id === active.routineId);
    if (i >= 0 && gym.routines.length)
      gym.rotationNextId = gym.routines[(i + 1) % gym.routines.length].id;
  }
  delete gym.activeSession;
  return { session, summary };
}

export function discardActiveSession(gym: GymState) {
  delete gym.activeSession;
}

/** Customs-aware re-export for the logger's muscle chips. */
export function primaryGroupOf(
  exercise: string, customs: GymCustomExercise[]
): MuscleGroup | null {
  return groupsForExercise(exercise, customs)[0] ?? null;
}

// ── progression hint ─────────────────────────────────────────────────
export interface ProgressionHint {
  kind: "up" | "match";
  /** Suggested first-working-set weight (kg) for kind:"up". */
  suggestedKg: number;
  message: string;
}

/** Honest next-step hint from last time: all working sets hit the
 *  rep target -> try a small jump; any set missed -> match last
 *  time. Null with no history, no rep target, or bodyweight work. */
export function progressionHint(
  last: LastPerformance | null, targetReps: number, unit: WeightUnit = "kg"
): ProgressionHint | null {
  if (!last || targetReps <= 0 || last.topWeightKg <= 0 || !last.sets.length)
    return null;
  const hitAll = last.sets.every((s) => s.reps >= targetReps);
  if (!hitAll)
    return {
      kind: "match", suggestedKg: last.topWeightKg,
      message: `Match last time — ${last.summary}. Hit ${targetReps} on every set, then add weight.`,
    };
  const jumpKg = unit === "lb" ? 5 * 0.45359237 : 2.5;
  const suggestedKg = Math.round((last.topWeightKg + jumpKg) * 100) / 100;
  return {
    kind: "up", suggestedKg,
    message: `You hit ${targetReps} on every set last time — try ${fmtWeight(suggestedKg, unit)} today (+${unit === "lb" ? "5 lb" : "2.5 kg"}).`,
  };
}

// ── repeat last workout ──────────────────────────────────────────────
/** Most recent completed session with at least one working set. */
export function lastCompletedSession(sessions: GymSession[]): GymSession | null {
  return [...sessions]
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s.date.localeCompare(a.s.date) || b.i - a.i)
    .map(({ s }) => s)
    .find((s) => s.entries.some((e) => e.sets.some((x) => x.done && !x.warmup)))
    ?? null;
}

/** Start a new active session prefilled exactly from the last
 *  completed one (exercises, weights, reps; warm-ups kept as W).
 *  Routine link kept only if that routine still exists. */
export function startRepeatLastSession(
  gym: GymState, dateKey: string, nowMs: number, makeId: () => string
): GymActiveSession | null {
  const last = lastCompletedSession(gym.sessions);
  if (!last) return null;
  const routineStillExists = last.routineId
    && gym.routines.some((r) => r.id === last.routineId);
  const active: GymActiveSession = {
    id: makeId(), title: last.title,
    ...(routineStillExists ? { routineId: last.routineId } : {}),
    date: dateKey, startedAt: nowMs,
    entries: last.entries
      .filter((e) => e.sets.some((x) => x.done))
      .map((e) => {
        const sets = e.sets.filter((x) => x.done)
          .map((x) => ({ ...x, done: false }));
        return {
          id: makeId(), exercise: e.exercise,
          ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
          targetSets: sets.filter((x) => !x.warmup).length || sets.length,
          targetReps: 0,
          sets,
        };
      }),
  };
  gym.activeSession = active;
  return active;
}
