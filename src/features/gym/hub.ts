// hub.ts — G5 hub signals: the pure selector behind Verve Home's Gym
// card. Everything is derived live from the gym slice (no schema
// change, nothing stored twice): next workout, sets left today,
// body-lit %, streak, last workout, resume state.
//
// Cross-signal policy (documented, deliberate): workouts surface in
// the hub read-only — this card + Calendar chips. There is no gym
// habit/XP coupling: Verve has no gym habit by default and XP is
// habit-owned, so auto-ticking a habit by name-matching would invent
// coupling and double-count (the Gym day score already counts
// training separately from habits).

import type { GymState } from "@/lib/store";
import {
  bodyLitPercent, litGroupCount, routineEntriesToday, setsLeftToday,
  weeklySets,
} from "./muscles.ts";
import { nextInRotation, routineForWeekday } from "./library.ts";
import { streaks } from "./progress.ts";

export interface GymHubSummary {
  /** empty = no routines yet; active = workout in progress. */
  state: "empty" | "ready" | "active";
  nextRoutine: { name: string; focus?: string; assignedToday: boolean } | null;
  /** Sets planned/done/left for today's (or the active) workout. */
  sets: { planned: number; done: number; left: number } | null;
  bodyLit: number; // 0–100 this week
  litGroups: number; // of 7
  dayStreak: number;
  weekStreak: number;
  lastWorkout: { title: string; date: string } | null;
  resumeTitle: string | null;
  ctaHref: string;
  ctaLabel: string;
  /** One-line summary for the generic registry card. */
  line: string;
}

export function gymHubSummary(gym: GymState, todayKey: string): GymHubSummary {
  const sets = weeklySets(gym.sessions, todayKey, gym.customExercises);
  const bodyLit = bodyLitPercent(sets);
  const litGroups = litGroupCount(sets);
  const streak = streaks(gym.sessions, todayKey, gym.cardio, gym.weekPlan);
  const last = [...gym.sessions]
    .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const lastWorkout = last ? { title: last.title, date: last.date } : null;

  const weekday = (new Date(todayKey + "T12:00:00").getDay() + 6) % 7;
  const assigned = routineForWeekday(gym, weekday);
  const next = assigned ?? nextInRotation(gym);
  const nextRoutine = next
    ? { name: next.name, focus: next.focus, assignedToday: Boolean(assigned) }
    : null;

  const base = {
    bodyLit, litGroups,
    dayStreak: streak.currentDayStreak,
    weekStreak: streak.currentWeekStreak,
    lastWorkout, nextRoutine,
  };

  if (gym.activeSession) {
    const entries = gym.activeSession.entries.filter((e) => !e.skipped);
    const planned = entries.reduce((n, e) => n + e.sets.length, 0);
    const done = entries.reduce(
      (n, e) => n + e.sets.filter((s) => s.done && !s.warmup).length, 0);
    return {
      ...base, state: "active",
      sets: { planned, done, left: Math.max(0, planned - done) },
      resumeTitle: gym.activeSession.title,
      ctaHref: "/gym/session",
      ctaLabel: `Resume ${gym.activeSession.title}`,
      line: planned === 0
        ? `Workout in progress · ${gym.activeSession.title} · no exercises yet`
        : `Workout in progress · ${gym.activeSession.title} · ${done}/${planned} sets done`,
    };
  }

  if (!next) {
    return {
      ...base, state: "empty", sets: null, resumeTitle: null,
      ctaHref: "/gym/plan", ctaLabel: "Add my 6-day plan",
      line: gym.sessions.length
        ? `${gym.sessions.length} workout${gym.sessions.length === 1 ? "" : "s"} logged · add your 6-day plan in Plan`
        : "Your training space is ready — add your 6-day plan",
    };
  }

  // Same semantics as Gym Today: only this routine's own sessions
  // today count — quick log / other workouts don't eat its sets.
  const setsToday = setsLeftToday(next.exercises,
    routineEntriesToday(gym.sessions, gym.activeSession, next.id, todayKey));
  const when = assigned ? "Today" : "Next in rotation";
  return {
    ...base, state: "ready", sets: setsToday, resumeTitle: null,
    ctaHref: "/gym", ctaLabel: `Start ${next.name}`,
    line: setsToday.planned === 0
      ? `${when}: ${next.name} · no exercises yet — add some in Plan`
      : setsToday.left === 0
        ? `${next.name} complete 🔥 · body ${bodyLit}% lit this week`
        : `${when}: ${next.name}${next.focus ? ` (${next.focus})` : ""} · ${setsToday.left} sets left · body ${bodyLit}% lit`,
  };
}

/** Completed workouts on a day, for Calendar chips (derived, read-only).
 *  Sessions with no done sets don't count as trained. */
export function workoutsOnDay(
  gym: GymState, dateKey: string
): { title: string; sets: number }[] {
  return gym.sessions
    .filter((s) => s.date === dateKey)
    .map((s) => ({
      title: s.title,
      sets: s.entries.reduce(
        (n, e) => n + e.sets.filter((x) => x.done && !x.warmup).length, 0),
    }))
    .filter((w) => w.sets > 0);
}
