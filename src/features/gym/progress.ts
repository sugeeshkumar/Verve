// progress.ts — G4 domain logic: history, PRs, progression series,
// weekly trend, consistency heatmap/streaks, body weight, goals.
// Pure (no React) so node tests can exercise it. Done sets only count
// everywhere, matching the muscle glow and G3 PR detection (top weight
// strictly beats the previous best; first-ever logging is not a PR).

import type {
  GymBodyWeight, GymCardio, GymCustomExercise, GymGoal, GymSession,
} from "@/lib/store";
import {
  MUSCLE_GROUPS, addDaysKey, groupsForExercise, weekStartKey, weeklySets,
  type MuscleGroup,
} from "./muscles.ts";
import { fmtWeight, kgToDisplay, type WeightUnit } from "./units.ts";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Stable identity for an exercise across sessions: library id when
 *  linked, else normalised name (quick logs carry no id). */
export const exerciseKey = (e: { exercise: string; exerciseId?: string }) =>
  e.exerciseId ?? `name:${norm(e.exercise)}`;

/** Epley estimated 1RM. A true single is itself, not 103% of itself. */
export function est1RM(weightKg: number, reps: number): number {
  if (!(weightKg > 0) || reps < 1) return 0;
  if (reps === 1) return weightKg;
  return round1(weightKg * (1 + reps / 30));
}

// ── session stats / history ──────────────────────────────────────────
export interface SessionStats {
  doneSets: number;
  volumeKg: number;
  muscles: MuscleGroup[]; // primary groups trained
}

export function sessionStats(
  session: GymSession, customs: GymCustomExercise[] = []
): SessionStats {
  let doneSets = 0, volumeKg = 0;
  const muscles = new Set<MuscleGroup>();
  for (const e of session.entries) {
    const done = e.sets.filter((s) => s.done && !s.warmup);
    if (!done.length) continue;
    doneSets += done.length;
    volumeKg += done.reduce((n, s) => n + s.weightKg * s.reps, 0);
    const [primary] = groupsForExercise(e.exercise, customs);
    if (primary) muscles.add(primary);
  }
  return { doneSets, volumeKg: Math.round(volumeKg), muscles: [...muscles] };
}

/** Newest first; same-day sessions keep reverse insertion order. */
export function historyList(sessions: GymSession[]): GymSession[] {
  return sessions
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s.date.localeCompare(a.s.date) || b.i - a.i)
    .map(({ s }) => s);
}

export interface RemovedSession { session: GymSession; index: number }

export function removeSession(
  sessions: GymSession[], sessionId: string
): { sessions: GymSession[]; removed: RemovedSession | null } {
  const index = sessions.findIndex((s) => s.id === sessionId);
  if (index < 0) return { sessions, removed: null };
  return {
    sessions: sessions.filter((s) => s.id !== sessionId),
    removed: { session: sessions[index], index },
  };
}

export function restoreSession(
  sessions: GymSession[], removed: RemovedSession
): GymSession[] {
  if (sessions.some((s) => s.id === removed.session.id)) return sessions;
  const next = [...sessions];
  next.splice(Math.min(removed.index, next.length), 0, removed.session);
  return next;
}

// ── PRs ──────────────────────────────────────────────────────────────
export interface ExercisePR {
  key: string;
  name: string;
  sessions: number; // sessions this exercise appears in (done sets)
  lastDate: string;
  bestWeight: { kg: number; reps: number; date: string } | null;
  best1RM: { kg: number; weightKg: number; reps: number; date: string } | null;
  bestSetVolume: { kg: number; weightKg: number; reps: number; date: string } | null;
  bestSessionVolume: { kg: number; date: string } | null;
  /** Most recent date a best was set (board sort); "" when no weighted sets. */
  latestPRDate: string;
}

export interface PREvent {
  key: string; name: string; date: string;
  kind: "weight" | "1rm";
  kg: number; previousKg: number;
}

const chronological = (sessions: GymSession[]) =>
  sessions.map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.date.localeCompare(b.s.date) || a.i - b.i)
    .map(({ s }) => s);

/** Per-exercise PR board, most recent PR first. */
export function prBoard(sessions: GymSession[]): ExercisePR[] {
  const byKey = new Map<string, ExercisePR>();
  for (const s of chronological(sessions)) {
    const seenThisSession = new Set<string>();
    for (const e of s.entries) {
      const done = e.sets.filter((x) => x.done && !x.warmup);
      if (!done.length) continue;
      const key = exerciseKey(e);
      let pr = byKey.get(key);
      if (!pr) {
        pr = {
          key, name: e.exercise, sessions: 0, lastDate: s.date,
          bestWeight: null, best1RM: null, bestSetVolume: null,
          bestSessionVolume: null, latestPRDate: "",
        };
        byKey.set(key, pr);
      }
      pr.name = e.exercise;
      pr.lastDate = s.date;
      if (!seenThisSession.has(key)) { pr.sessions++; seenThisSession.add(key); }
      let entryVolume = 0;
      for (const set of done) {
        entryVolume += set.weightKg * set.reps;
        if (set.weightKg <= 0) continue;
        if (!pr.bestWeight || set.weightKg > pr.bestWeight.kg)
          pr.bestWeight = { kg: set.weightKg, reps: set.reps, date: s.date };
        const one = est1RM(set.weightKg, set.reps);
        if (!pr.best1RM || one > pr.best1RM.kg)
          pr.best1RM = { kg: one, weightKg: set.weightKg, reps: set.reps, date: s.date };
        const vol = set.weightKg * set.reps;
        if (!pr.bestSetVolume || vol > pr.bestSetVolume.kg)
          pr.bestSetVolume = { kg: vol, weightKg: set.weightKg, reps: set.reps, date: s.date };
      }
      if (entryVolume > 0 && (!pr.bestSessionVolume || entryVolume > pr.bestSessionVolume.kg))
        pr.bestSessionVolume = { kg: Math.round(entryVolume), date: s.date };
    }
  }
  for (const pr of byKey.values())
    pr.latestPRDate = [pr.bestWeight?.date, pr.best1RM?.date,
      pr.bestSetVolume?.date, pr.bestSessionVolume?.date]
      .filter(Boolean).sort().at(-1) ?? "";
  return [...byKey.values()].sort((a, b) =>
    b.latestPRDate.localeCompare(a.latestPRDate) || a.name.localeCompare(b.name));
}

/** Chronological PR events (weight + est. 1RM), newest first. First
 *  time an exercise is logged sets the baseline — not a PR, matching
 *  G3's finish-summary detection. */
export function prEvents(sessions: GymSession[], limit = 20): PREvent[] {
  const bestWeight = new Map<string, number>();
  const best1RM = new Map<string, number>();
  const events: PREvent[] = [];
  for (const s of chronological(sessions)) {
    // Collapse a session to its best per exercise first, so multiple
    // sets in one workout produce at most one event per kind.
    const sessionBest = new Map<string, { name: string; kg: number; one: number }>();
    for (const e of s.entries)
      for (const set of e.sets) {
        if (!set.done || set.warmup || set.weightKg <= 0) continue;
        const key = exerciseKey(e);
        const cur = sessionBest.get(key) ?? { name: e.exercise, kg: 0, one: 0 };
        cur.name = e.exercise;
        cur.kg = Math.max(cur.kg, set.weightKg);
        cur.one = Math.max(cur.one, est1RM(set.weightKg, set.reps));
        sessionBest.set(key, cur);
      }
    for (const [key, v] of sessionBest) {
      const prevW = bestWeight.get(key) ?? 0;
      const prev1 = best1RM.get(key) ?? 0;
      if (prevW > 0 && v.kg > prevW)
        events.push({ key, name: v.name, date: s.date, kind: "weight", kg: v.kg, previousKg: prevW });
      else if (prev1 > 0 && v.one > prev1)
        events.push({ key, name: v.name, date: s.date, kind: "1rm", kg: v.one, previousKg: prev1 });
      bestWeight.set(key, Math.max(prevW, v.kg));
      best1RM.set(key, Math.max(prev1, v.one));
    }
  }
  return events.reverse().slice(0, limit);
}

// ── progression series ───────────────────────────────────────────────
export interface ExercisePoint {
  date: string;
  topWeightKg: number;
  best1RMKg: number;
  volumeKg: number;
  sets: number;
}

/** One point per training day for an exercise (same-day sessions merge). */
export function exerciseSeries(sessions: GymSession[], key: string): ExercisePoint[] {
  const byDate = new Map<string, ExercisePoint>();
  for (const s of chronological(sessions))
    for (const e of s.entries) {
      if (exerciseKey(e) !== key) continue;
      const done = e.sets.filter((x) => x.done && !x.warmup);
      if (!done.length) continue;
      const p = byDate.get(s.date) ?? {
        date: s.date, topWeightKg: 0, best1RMKg: 0, volumeKg: 0, sets: 0,
      };
      for (const set of done) {
        p.topWeightKg = Math.max(p.topWeightKg, set.weightKg);
        p.best1RMKg = Math.max(p.best1RMKg, est1RM(set.weightKg, set.reps));
        p.volumeKg += set.weightKg * set.reps;
        p.sets++;
      }
      byDate.set(s.date, p);
    }
  return [...byDate.values()]
    .map((p) => ({ ...p, volumeKg: Math.round(p.volumeKg) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface TrainedExercise {
  key: string; name: string; lastDate: string; sessions: number;
}

/** Exercises with logged history, most recently trained first. */
export function trainedExercises(sessions: GymSession[]): TrainedExercise[] {
  return prBoard(sessions)
    .map((pr) => ({ key: pr.key, name: pr.name, lastDate: pr.lastDate, sessions: pr.sessions }))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name));
}

// ── weekly trend / heatmap / streaks ─────────────────────────────────
export interface WeekTrend {
  weekStart: string; // Monday YYYY-MM-DD
  volumeKg: number;
  sets: number;
  sessions: number;
  groupSets: Record<MuscleGroup, number>;
}

export function weeklyTrend(
  sessions: GymSession[], todayKey: string, weeks = 8,
  customs: GymCustomExercise[] = []
): WeekTrend[] {
  const thisMonday = weekStartKey(todayKey);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDaysKey(thisMonday, -7 * (weeks - 1 - i));
    const end = addDaysKey(start, 7);
    const inWeek = sessions.filter((s) => s.date >= start && s.date < end);
    let volumeKg = 0, sets = 0;
    for (const s of inWeek) {
      const st = sessionStats(s, customs);
      volumeKg += st.volumeKg; sets += st.doneSets;
    }
    return {
      weekStart: start, volumeKg, sets, sessions: inWeek.length,
      groupSets: weeklySets(sessions, start, customs),
    };
  });
}

export interface HeatCell {
  date: string; sets: number; sessions: number; future: boolean;
}

/** GitHub-style consistency grid: `weeks` columns Mon..Sun ending with
 *  the current week. Cells after today are flagged future. */
export function heatmap(
  sessions: GymSession[], todayKey: string, weeks = 12,
  cardio: GymCardio[] = []
): HeatCell[][] {
  const firstMonday = addDaysKey(weekStartKey(todayKey), -7 * (weeks - 1));
  const byDate = new Map<string, { sets: number; sessions: number }>();
  for (const s of sessions) {
    const cur = byDate.get(s.date) ?? { sets: 0, sessions: 0 };
    cur.sessions++;
    cur.sets += s.entries.reduce(
      (n, e) => n + e.sets.filter((x) => x.done && !x.warmup).length, 0);
    byDate.set(s.date, cur);
  }
  for (const c of cardio) {
    const cur = byDate.get(c.date) ?? { sets: 0, sessions: 0 };
    cur.sessions++;
    cur.sets += Math.max(1, Math.round(c.minutes / 10)); // cardio day lights up
    byDate.set(c.date, cur);
  }
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDaysKey(firstMonday, w * 7 + d);
      const hit = byDate.get(date);
      return {
        date, sets: hit?.sets ?? 0, sessions: hit?.sessions ?? 0,
        future: date > todayKey,
      };
    }));
}

export interface Streaks {
  trainingDays: number;
  totalSessions: number;
  /** Consecutive training days ending today (or yesterday, so the
   *  streak doesn't read 0 before today's workout). Planned rest
   *  days don't break it; a missed scheduled day can be absorbed
   *  by a banked earned rest day (see below). */
  currentDayStreak: number;
  longestDayStreak: number;
  /** Consecutive weeks with ≥1 session, ending this or last week. */
  currentWeekStreak: number;
  sessionsThisWeek: number;
  /** Earned rest days banked (max 2): +1 every 7 training days in a
   *  run. A banked day automatically absorbs one missed scheduled
   *  day so the run survives. */
  bankedRestDays: number;
  /** Missed scheduled days absorbed by banked rest so far. */
  absorbedRestDays: number;
}

const weekdayOf = (key: string) =>
  (new Date(key + "T12:00:00").getDay() + 6) % 7; // Mon=0

export function streaks(
  sessions: GymSession[], todayKey: string, cardio: GymCardio[] = [],
  weekPlan?: (string | null)[]
): Streaks {
  const days = [...new Set([...sessions.map((s) => s.date), ...cardio.map((c) => c.date)])].sort();
  const daySet = new Set(days);
  const hasPlan = Boolean(weekPlan?.some(Boolean));

  // Forward simulation for day run + earned rest bank. Rule, plainly:
  // train 7 days in a run (planned rest days in between don't break
  // it) and you bank 1 rest day, up to 2. Miss a scheduled day and a
  // banked rest day is spent automatically — the run survives. With
  // no week plan set, any missed day can be absorbed the same way.
  // Today is grace: not training yet today spends/breaks nothing.
  let run = 0, longest = 0, bank = 0, absorbed = 0;
  if (days.length) {
    const train = () => {
      run++;
      longest = Math.max(longest, run);
      if (run % 7 === 0) bank = Math.min(2, bank + 1);
    };
    let cursor = days[0];
    const yesterday = addDaysKey(todayKey, -1);
    while (cursor <= yesterday) {
      if (daySet.has(cursor)) train();
      else if (hasPlan && !weekPlan![weekdayOf(cursor)]) {
        // Planned rest: run pauses, doesn't break, doesn't count.
      } else if (run > 0 && bank > 0) {
        bank--; absorbed++; // earned rest absorbs the missed day
      } else {
        run = 0;
      }
      cursor = addDaysKey(cursor, 1);
    }
    if (daySet.has(todayKey)) train();
    // If the run already broke before yesterday, current reads 0 —
    // matching the old semantics (last trained Monday -> 0 by Sunday
    // unless banked rest covered the gap).
  }

  const weekSet = new Set(days.map((d) => weekStartKey(d)));
  let weekStreak = 0;
  let wCursor = weekStartKey(todayKey);
  if (!weekSet.has(wCursor)) wCursor = addDaysKey(wCursor, -7);
  while (weekSet.has(wCursor)) { weekStreak++; wCursor = addDaysKey(wCursor, -7); }

  const start = weekStartKey(todayKey), end = addDaysKey(start, 7);
  return {
    trainingDays: days.length,
    totalSessions: sessions.length,
    currentDayStreak: run,
    longestDayStreak: longest,
    currentWeekStreak: weekStreak,
    sessionsThisWeek: sessions.filter((s) => s.date >= start && s.date < end).length,
    bankedRestDays: bank,
    absorbedRestDays: absorbed,
  };
}

// ── body weight ──────────────────────────────────────────────────────
export const sortedBodyWeight = (entries: GymBodyWeight[]) =>
  [...entries].sort((a, b) => a.date.localeCompare(b.date));

export interface BodyWeightSummary {
  latest: GymBodyWeight | null;
  /** Change vs the previous entry (kg), null with <2 entries. */
  changeKg: number | null;
  /** Change vs the entry closest to 30 days before latest. */
  change30Kg: number | null;
}

export function bodyWeightSummary(entries: GymBodyWeight[]): BodyWeightSummary {
  const sorted = sortedBodyWeight(entries);
  const latest = sorted.at(-1) ?? null;
  if (!latest) return { latest: null, changeKg: null, change30Kg: null };
  const prev = sorted.at(-2);
  const target30 = addDaysKey(latest.date, -30);
  let nearest30: GymBodyWeight | null = null;
  for (const e of sorted.slice(0, -1))
    if (!nearest30
        || Math.abs(Date.parse(e.date) - Date.parse(target30))
          < Math.abs(Date.parse(nearest30.date) - Date.parse(target30)))
      nearest30 = e;
  return {
    latest,
    changeKg: prev ? round1(latest.kg - prev.kg) : null,
    change30Kg: nearest30 && nearest30 !== prev
      ? round1(latest.kg - nearest30.kg) : null,
  };
}

/** One entry per day: logging again on the same date replaces it. */
export function upsertBodyWeight(
  entries: GymBodyWeight[], date: string, kg: number, makeId: () => string
): GymBodyWeight[] {
  const rest = entries.filter((e) => e.date !== date);
  return sortedBodyWeight([...rest, { id: makeId(), date, kg: round1(kg) }]);
}

// ── fitness goals ────────────────────────────────────────────────────
export interface GoalProgress {
  current: number;
  /** 0..1 toward target. */
  pct: number;
  achieved: boolean;
  /** Human line, e.g. "72.5 / 100 kg" or "3 / 5 this week". */
  label: string;
  /** True when progress is derived from real logged data. */
  derived: boolean;
}

/** Goal targets are stored in kg; `unit` only changes the label. */
export function goalProgress(
  goal: GymGoal, sessions: GymSession[], bodyWeight: GymBodyWeight[],
  todayKey: string, unit: WeightUnit = "kg"
): GoalProgress {
  const kind = goal.kind ?? "manual";
  const clampPct = (n: number) => Math.min(1, Math.max(0, n));

  if (kind === "exercise") {
    const key = goal.exerciseId ?? `name:${norm(goal.exerciseName ?? goal.title)}`;
    const board = prBoard(sessions);
    const goalName = norm(goal.exerciseName ?? "");
    const pr = board.find((p) => p.key === key)
      ?? board.find((p) => norm(p.name) === goalName)
      // Quick logs say "Bench", library says "BB Bench Press" — match
      // when one name's words are a subset of the other's.
      ?? board.find((p) => {
        const a = norm(p.name).split(" "), b = goalName.split(" ");
        return b.length > 0 && (b.every((w) => a.includes(w))
          || a.every((w) => b.includes(w)));
      });
    const current = pr?.bestWeight?.kg ?? 0;
    return {
      current, derived: true,
      pct: goal.target > 0 ? clampPct(current / goal.target) : 0,
      achieved: goal.target > 0 && current >= goal.target,
      label: `${kgToDisplay(current, unit)} / ${kgToDisplay(goal.target, unit)} ${unit}`,
    };
  }
  if (kind === "frequency") {
    const start = weekStartKey(todayKey), end = addDaysKey(start, 7);
    const current = new Set(
      sessions.filter((s) => s.date >= start && s.date < end).map((s) => s.date)
    ).size;
    return {
      current, derived: true,
      pct: goal.target > 0 ? clampPct(current / goal.target) : 0,
      achieved: goal.target > 0 && current >= goal.target,
      label: `${current} / ${goal.target} days this week`,
    };
  }
  if (kind === "bodyweight") {
    const latest = sortedBodyWeight(bodyWeight).at(-1);
    const current = latest?.kg ?? 0;
    const start = goal.start ?? goal.current;
    // Direction-aware: works for gaining toward 80 or cutting toward 65.
    const span = goal.target - start;
    const pct = !latest ? 0
      : span === 0 ? (current === goal.target ? 1 : 0)
      : clampPct((current - start) / span);
    return {
      current, derived: true, pct,
      achieved: Boolean(latest) && pct >= 1,
      label: latest
        ? `${fmtWeight(current, unit)} · target ${fmtWeight(goal.target, unit)}`
        : `target ${fmtWeight(goal.target, unit)} · no weigh-in yet`,
    };
  }
  return {
    current: goal.current, derived: false,
    pct: goal.target > 0 ? clampPct(goal.current / goal.target) : 0,
    achieved: goal.target > 0 && goal.current >= goal.target,
    label: `${goal.current} / ${goal.target}${goal.unit ? ` ${goal.unit}` : ""}`,
  };
}

export { MUSCLE_GROUPS };
