// cardio.ts — duration-based work (treadmill, cycle, swim…).
// Kept out of strength sets/volume/PRs. Rules (documented for Sugeesh):
//  • Day score: training portion = sets/12 + cardioMinutes/60, capped
//    at full — 30 min cardio alone earns half the training points.
//  • Muscle glow: leg cardio (walk/run/cycle/rower/elliptical/stairs/
//    skipping) adds light legs glow = min(3, minutes/10) set-equivalents
//    per week (20 min ≈ 2 sets, never more than 3 from cardio).
//  • Streaks/consistency: a cardio day counts as a training day.
import type { GymCardio } from "@/lib/store";
import { addDaysKey, weekStartKey } from "./muscles.ts";

export interface CardioKind { key: string; label: string; leg: boolean; aliases: string[] }
export const CARDIO_KINDS: CardioKind[] = [
  { key: "treadmill", label: "Treadmill walk/run", leg: true, aliases: ["treadmill", "walk", "walking", "run", "running", "jog", "jogging"] },
  { key: "cycle", label: "Cycle", leg: true, aliases: ["cycle", "cycling", "bike", "biking", "spin"] },
  { key: "rower", label: "Rower", leg: true, aliases: ["rower", "rowing machine", "erg"] },
  { key: "elliptical", label: "Elliptical", leg: true, aliases: ["elliptical", "cross trainer", "crosstrainer"] },
  { key: "stairs", label: "Stair climber", leg: true, aliases: ["stairs", "stair climber", "stairmaster", "stepper"] },
  { key: "skipping", label: "Skipping", leg: true, aliases: ["skipping", "skip", "jump rope", "rope"] },
  { key: "swimming", label: "Swimming", leg: false, aliases: ["swimming", "swim", "pool"] },
  { key: "custom", label: "Custom cardio", leg: false, aliases: [] },
];
export const cardioKind = (key: string) =>
  CARDIO_KINDS.find((k) => k.key === key) ?? CARDIO_KINDS[CARDIO_KINDS.length - 1];

export interface ParsedCardio {
  kind: string; label: string; minutes: number;
  distanceKm?: number; calories?: number;
}

/** "treadmill 20 min", "cycle 30 min 8 km", "swim 45m 300 kcal",
 *  "walk 2 km 25 min". Returns null when it isn't cardio-shaped. */
export function parseCardioQuick(input: string): ParsedCardio | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, " ");
  const minM = text.match(/(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes|m)\b/);
  if (!minM) return null;
  const minutes = Math.round(parseFloat(minM[1]));
  if (!(minutes >= 1 && minutes <= 1440)) return null;
  let kind: CardioKind | null = null;
  for (const k of CARDIO_KINDS)
    if (k.aliases.some((a) => new RegExp(`\\b${a.replace(/ /g, "\\s+")}\\b`).test(text))) { kind = k; break; }
  if (!kind) return null;
  const kmM = text.match(/(\d+(?:\.\d+)?)\s*(?:km|kilometers?|kilometres?)\b/);
  const miM = text.match(/(\d+(?:\.\d+)?)\s*(?:mi|miles?)\b/);
  const calM = text.match(/(\d+(?:\.\d+)?)\s*(?:kcal|cal|calories)\b/);
  const distanceKm = kmM ? parseFloat(kmM[1])
    : miM ? Math.round(parseFloat(miM[1]) * 1.60934 * 100) / 100 : undefined;
  return {
    kind: kind.key, label: kind.label, minutes,
    ...(distanceKm && distanceKm > 0 && distanceKm <= 1000 ? { distanceKm } : {}),
    ...(calM ? { calories: Math.round(parseFloat(calM[1])) } : {}),
  };
}

export const cardioMinutesOnDay = (cardio: GymCardio[], dateKey: string) =>
  cardio.filter((c) => c.date === dateKey).reduce((n, c) => n + c.minutes, 0);

export function weeklyCardio(cardio: GymCardio[], todayKey: string) {
  const start = weekStartKey(todayKey), end = addDaysKey(start, 7);
  const inWeek = cardio.filter((c) => c.date >= start && c.date < end);
  return {
    minutes: inWeek.reduce((n, c) => n + c.minutes, 0),
    distanceKm: Math.round(inWeek.reduce((n, c) => n + (c.distanceKm ?? 0), 0) * 10) / 10,
    sessions: inWeek.length,
    legMinutes: inWeek.filter((c) => cardioKind(c.kind).leg)
      .reduce((n, c) => n + c.minutes, 0),
  };
}

/** Light legs glow from leg cardio, in set-equivalents (cap 3/week). */
export const cardioLegGlowSets = (cardio: GymCardio[], todayKey: string) =>
  Math.min(3, weeklyCardio(cardio, todayKey).legMinutes / 10);

/** Last `weeks` Mon-start weeks of cardio minutes, oldest first. */
export function cardioWeeklyTrend(cardio: GymCardio[], todayKey: string, weeks = 8) {
  const thisMonday = weekStartKey(todayKey);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDaysKey(thisMonday, -7 * (weeks - 1 - i));
    const end = addDaysKey(start, 7);
    const inWeek = cardio.filter((c) => c.date >= start && c.date < end);
    return {
      weekStart: start,
      minutes: inWeek.reduce((n, c) => n + c.minutes, 0),
      sessions: inWeek.length,
    };
  });
}

export const cardioSummary = (c: GymCardio) =>
  `${c.minutes} min${c.distanceKm ? ` · ${c.distanceKm} km` : ""}${c.calories ? ` · ${c.calories} kcal` : ""}`;

export function removeCardio(cardio: GymCardio[], id: string) {
  const index = cardio.findIndex((c) => c.id === id);
  if (index < 0) return { cardio, removed: null as { entry: GymCardio; index: number } | null };
  return { cardio: cardio.filter((c) => c.id !== id), removed: { entry: cardio[index], index } };
}
export function restoreCardio(cardio: GymCardio[], removed: { entry: GymCardio; index: number }) {
  if (cardio.some((c) => c.id === removed.entry.id)) return cardio;
  const next = [...cardio];
  next.splice(Math.min(removed.index, next.length), 0, removed.entry);
  return next;
}
