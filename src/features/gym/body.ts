// body.ts — 2D recovery body-map logic + SetGraph-style helpers:
// plate calculator, records per rep range, compare last two sessions,
// unassigned-exercise detection. Pure, node-testable.
//
// Recovery rule (documented for the UI legend): a muscle trained
// today (primary) is full red (1). It fades over ~72h by calendar
// days since last trained: today 1, yesterday .7, 2 days .45,
// 3 days .18, 4+ days rested (0, soft green in the UI). Secondary
// work counts half and never exceeds .55 on its own. More sets in
// the last session deepen the colour within that day's ceiling.
// Warm-up sets never redden a muscle. Leg cardio gives legs a light
// tint only (max .35), like the old glow rule.

import type { GymCardio, GymCustomExercise, GymSession } from "@/lib/store";
import {
  MUSCLE_GROUPS, addDaysKey, groupsForExercise, weekStartKey, workingSets,
  type MuscleGroup,
} from "./muscles.ts";
import { est1RM, exerciseKey } from "./progress.ts";
import type { WeightUnit } from "./units.ts";

export interface MuscleRecovery {
  group: MuscleGroup;
  /** 0 rested … 1 just trained (full red). */
  intensity: number;
  status: "just-trained" | "recovering" | "rested" | "untrained";
  lastTrained: string | null; // YYYY-MM-DD
  daysSince: number | null;
  setsThisWeek: number; // primary working sets, Mon–Sun
  volumeThisWeekKg: number; // primary-entry working volume
}

const DAY_CEILING = [1, 0.7, 0.45, 0.18]; // index = days since

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round(
    (Date.parse(toKey + "T12:00:00") - Date.parse(fromKey + "T12:00:00")) / 86400000);
}

export function muscleRecovery(
  sessions: GymSession[], todayKey: string,
  customs: GymCustomExercise[] = [], cardio: GymCardio[] = []
): Record<MuscleGroup, MuscleRecovery> {
  const weekStart = weekStartKey(todayKey);
  const weekEnd = addDaysKey(weekStart, 7);
  const out = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, {
    group: g, intensity: 0, status: "untrained" as const,
    lastTrained: null, daysSince: null, setsThisWeek: 0, volumeThisWeekKg: 0,
  }])) as Record<MuscleGroup, MuscleRecovery>;
  const primaryToday = new Set<MuscleGroup>();

  for (const s of sessions) {
    const age = daysBetween(s.date, todayKey);
    if (age < 0) continue;
    for (const e of s.entries) {
      const sets = workingSets(e.sets);
      if (!sets.length) continue;
      const groups = groupsForExercise(e.exercise, customs);
      groups.forEach((g, i) => {
        const r = out[g];
        const primary = i === 0;
        if (primary && age === 0) primaryToday.add(g);
        if (!r.lastTrained || s.date > r.lastTrained) r.lastTrained = s.date;
        if (primary && s.date >= weekStart && s.date < weekEnd) {
          r.setsThisWeek += sets.length;
          r.volumeThisWeekKg += sets.reduce((n, x) => n + x.weightKg * x.reps, 0);
        }
        const ceiling = age < DAY_CEILING.length ? DAY_CEILING[age] : 0;
        if (!ceiling) return;
        // Depth: 1 set = 60% of ceiling, 4+ sets = full ceiling.
        const depth = age === 0 && primary ? 1
          : 0.6 + 0.4 * Math.min(1, (sets.length - 1) / 3);
        const value = ceiling * depth * (primary ? 1 : 0.55);
        r.intensity = Math.max(r.intensity, value);
      });
    }
  }
  // Leg cardio: light tint, never full red.
  for (const c of cardio) {
    if (c.kind === "swimming" || c.kind === "custom") continue;
    const age = daysBetween(c.date, todayKey);
    if (age < 0 || age >= DAY_CEILING.length) continue;
    const r = out.legs;
    if (!r.lastTrained || c.date > r.lastTrained) r.lastTrained = c.date;
    r.intensity = Math.max(r.intensity, Math.min(0.35, DAY_CEILING[age] * 0.35));
  }
  for (const g of MUSCLE_GROUPS) {
    const r = out[g];
    r.intensity = Math.round(Math.min(1, r.intensity) * 100) / 100;
    r.volumeThisWeekKg = Math.round(r.volumeThisWeekKg);
    r.daysSince = r.lastTrained ? daysBetween(r.lastTrained, todayKey) : null;
    r.status = !r.lastTrained ? "untrained"
      : r.daysSince === 0 && primaryToday.has(r.group) ? "just-trained"
      : r.intensity > 0 ? "recovering" : "rested";
  }
  return out;
}

/** Plain-English recovery line for the tap summary. */
export function recoveryLabel(r: MuscleRecovery): string {
  if (r.status === "untrained") return "Not trained yet";
  if (r.status === "just-trained") return "Just trained — recovering";
  if (r.status === "rested") return "Rested — ready to train";
  return `Recovering · last trained ${r.daysSince} day${r.daysSince === 1 ? "" : "s"} ago`;
}

// ── plate calculator ─────────────────────────────────────────────────
export interface PlatePlan {
  totalDisplay: number;
  barDisplay: number;
  perSide: { plate: number; count: number }[];
  /** Achievable total with standard plates (≤ requested). */
  achievedDisplay: number;
  exact: boolean;
}

const PLATES: Record<WeightUnit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};

/** Plates per side for a barbell total. Bar defaults 20 kg / 45 lb.
 *  Greedy largest-first; reports the achievable total honestly when
 *  standard plates can't hit the number exactly (e.g. 71 kg). */
export function platePlan(
  totalDisplay: number, unit: WeightUnit = "kg", barDisplay?: number
): PlatePlan | null {
  const bar = barDisplay ?? (unit === "lb" ? 45 : 20);
  if (!(totalDisplay > bar) || totalDisplay > 2000) return null;
  let perSideKg = (totalDisplay - bar) / 2;
  const perSide: PlatePlan["perSide"] = [];
  for (const plate of PLATES[unit]) {
    const count = Math.floor((perSideKg + 1e-9) / plate);
    if (count > 0) {
      perSide.push({ plate, count });
      perSideKg -= count * plate;
    }
  }
  const loaded = perSide.reduce((n, p) => n + p.plate * p.count, 0);
  const achieved = Math.round((bar + loaded * 2) * 100) / 100;
  return {
    totalDisplay, barDisplay: bar, perSide,
    achievedDisplay: achieved,
    exact: Math.abs(achieved - totalDisplay) < 0.01,
  };
}

export const isBarbellExercise = (name: string, equipment = "") =>
  /barbell|bb\b|ez bar/i.test(`${name} ${equipment}`) && !/smith/i.test(name);

// ── records per rep range + compare last two sessions ───────────────
export interface RepRangeRecord {
  label: string; // "1–3 reps"
  bestKg: number; reps: number; date: string;
}
const RANGES: [string, number, number][] = [
  ["1–3 reps", 1, 3], ["4–6 reps", 4, 6], ["7–10 reps", 7, 10],
  ["11–15 reps", 11, 15], ["16+ reps", 16, 1000],
];

export function repRangeRecords(sessions: GymSession[], key: string): RepRangeRecord[] {
  const out: RepRangeRecord[] = [];
  for (const [label, lo, hi] of RANGES) {
    let best: RepRangeRecord | null = null;
    for (const s of sessions)
      for (const e of s.entries) {
        if (exerciseKey(e) !== key) continue;
        for (const set of workingSets(e.sets)) {
          if (set.weightKg <= 0 || set.reps < lo || set.reps > hi) continue;
          if (!best || set.weightKg > best.bestKg)
            best = { label, bestKg: set.weightKg, reps: set.reps, date: s.date };
        }
      }
    if (best) out.push(best);
  }
  return out;
}

export interface SessionCompare {
  latest: { date: string; topKg: number; volumeKg: number; sets: number; best1RMKg: number };
  previous: { date: string; topKg: number; volumeKg: number; sets: number; best1RMKg: number };
  topDeltaKg: number;
  volumeDeltaKg: number;
}

/** Last two training days for an exercise, newest vs the one before. */
export function compareLastTwo(sessions: GymSession[], key: string): SessionCompare | null {
  const byDate = new Map<string, SessionCompare["latest"]>();
  for (const s of sessions)
    for (const e of s.entries) {
      if (exerciseKey(e) !== key) continue;
      const sets = workingSets(e.sets);
      if (!sets.length) continue;
      const cur = byDate.get(s.date) ?? {
        date: s.date, topKg: 0, volumeKg: 0, sets: 0, best1RMKg: 0,
      };
      for (const set of sets) {
        cur.topKg = Math.max(cur.topKg, set.weightKg);
        cur.volumeKg += set.weightKg * set.reps;
        cur.sets++;
        cur.best1RMKg = Math.max(cur.best1RMKg, est1RM(set.weightKg, set.reps));
      }
      byDate.set(s.date, cur);
    }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (days.length < 2) return null;
  const latest = days[days.length - 1], previous = days[days.length - 2];
  latest.volumeKg = Math.round(latest.volumeKg);
  previous.volumeKg = Math.round(previous.volumeKg);
  return {
    latest, previous,
    topDeltaKg: Math.round((latest.topKg - previous.topKg) * 100) / 100,
    volumeDeltaKg: latest.volumeKg - previous.volumeKg,
  };
}

/** 1RM percentage table rows (50–100% in 5% steps), kg. */
export function oneRmTable(oneRmKg: number): { pct: number; kg: number }[] {
  if (!(oneRmKg > 0)) return [];
  return Array.from({ length: 11 }, (_, i) => {
    const pct = 50 + i * 5;
    return { pct, kg: Math.round(oneRmKg * pct) / 100 };
  });
}

// ── unassigned exercises ─────────────────────────────────────────────
/** Logged exercise names that map to no muscle group (quick-log
 *  typos / new movements), most recent first, deduped. */
export function unassignedExercises(
  sessions: GymSession[], customs: GymCustomExercise[] = []
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date));
  for (const s of sorted)
    for (const e of s.entries) {
      const name = e.exercise.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      if (groupsForExercise(name, customs).length === 0) out.push(name);
    }
  return out;
}
