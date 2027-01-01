// bloom.ts — pure helpers for the Bloom-style rooms (reading journal,
// happiness jar, future letters, savings jars, year in colour, quick
// capture). No React imports so node tests can exercise it.

import type { BloomState, DayEntry, ReadingSession } from "./store.ts";

export const FLOWERS = ["🌸", "🌷", "🌻", "🌺", "🪷", "🌼", "💐", "🌹"];

/** Pages read in the Mon–Sun week containing todayKey. */
export function pagesThisWeek(journal: ReadingSession[], todayKey: string): number {
  const d = new Date(todayKey + "T12:00:00");
  const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const start = monday.toISOString().slice(0, 10);
  const endD = new Date(monday); endD.setDate(monday.getDate() + 7);
  const end = endD.toISOString().slice(0, 10);
  return journal.filter((r) => r.date >= start && r.date < end)
    .reduce((sum, r) => sum + r.pages, 0);
}

/** Consecutive days with a reading session, ending today or yesterday. */
export function readingStreak(journal: ReadingSession[], todayKey: string): number {
  const days = new Set(journal.map((r) => r.date));
  const cursor = new Date(todayKey + "T12:00:00");
  if (!days.has(todayKey)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak++; cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const jarPct = (saved: number, target: number) =>
  target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

export const letterSealed = (openDate: string, todayKey: string) => openDate > todayKey;

/** Mood 1..5 → year-in-colour swatch. */
export const MOOD_COLOURS = ["", "#5b7fb8", "#8ec5ff", "#f2c14e", "#f29bb8", "#b388eb"];
export function yearColourDays(days: Record<string, DayEntry>, year: number) {
  const out: { key: string; mood: number | null }[] = [];
  const start = new Date(Date.UTC(year, 0, 1));
  const total = ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
  for (let i = 0; i < total; i++) {
    const d = new Date(start); d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    out.push({ key, mood: days[key]?.mood ?? null });
  }
  return out;
}

/** Quick capture: "Coffee with Mia tomorrow 5pm" → title/date/startMin.
 *  Local rules only, nothing leaves the device. Returns null if empty. */
export function parseQuickCapture(text: string, todayKey: string):
  { title: string; date: string; startMin: number } | null {
  let t = text.trim();
  if (!t) return null;
  let date = todayKey;
  const shift = (n: number) => {
    const d = new Date(todayKey + "T12:00:00"); d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };
  if (/\btomorrow\b/i.test(t)) { date = shift(1); t = t.replace(/\btomorrow\b/i, ""); }
  else if (/\btoday\b/i.test(t)) { t = t.replace(/\btoday\b/i, ""); }
  let startMin = 9 * 60;
  const m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    let h = Number(m[1]) % 12;
    if (/pm/i.test(m[3])) h += 12;
    startMin = h * 60 + Number(m[2] ?? 0);
    t = t.replace(m[0], "");
  }
  const title = t.replace(/\s+/g, " ").trim().replace(/\s+at$/i, "");
  return title ? { title: title[0].toUpperCase() + title.slice(1), date, startMin } : null;
}

export const bloomCounts = (b: BloomState) => ({
  happiness: b.happiness.length,
  sealedLetters: b.letters.filter((l) => !l.openedAt).length,
  jars: b.savingsJars.length,
});

import type { Chore, Goal, Medication, MedLog, Trip } from "./store.ts";
export const medTakenToday = (log: MedLog[], medId: string, todayKey: string) =>
  log.some((l) => l.medId === medId && l.date === todayKey);
export const medLow = (m: Medication) => m.tabletsLeft <= Math.max(3, m.perDose * 3);
export const daysUntil = (date: string, todayKey: string) =>
  Math.round((Date.parse(date + "T12:00:00") - Date.parse(todayKey + "T12:00:00")) / 86400000);
export const tripCountdown = (t: Trip, todayKey: string) => daysUntil(t.startDate, todayKey);
export function choreDue(c: Chore, todayKey: string): boolean {
  if (c.lastDone === todayKey) return false;
  if (c.recurrence === "daily") return true;
  const dow = (new Date(todayKey + "T12:00:00").getDay() + 6) % 7;
  if (!c.lastDone) return dow === c.weekday;
  return daysUntil(todayKey, c.lastDone) >= 7 || (dow === c.weekday && c.lastDone < todayKey);
}
export const goalGlow = (g: Goal) => g.milestones.length
  ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100) : 0;
export const PALETTES = [
  { id: "luminous", name: "Luminous mauve", accent: "#b388eb" },
  { id: "rose", name: "Rose dawn", accent: "#f29bb8" },
  { id: "ocean", name: "Ocean calm", accent: "#8ec5ff" },
  { id: "forest", name: "Forest glow", accent: "#7ee2a8" },
  { id: "amber", name: "Amber hour", accent: "#f2c14e" },
  { id: "berry", name: "Berry night", accent: "#e879c6" },
  { id: "sky", name: "Sky garden", accent: "#7dd3d8" },
  { id: "peach", name: "Peach bloom", accent: "#f2a65a" },
];
export const LANDSCAPES = [
  { id: "garden", name: "Garden hills", css: "linear-gradient(180deg,#7b5ea7,#e8a2b8 58%,#5d7a52)" },
  { id: "sea", name: "Sea horizon", css: "linear-gradient(180deg,#3a6ea7,#8ec5d8 58%,#2e5a52)" },
  { id: "mountain", name: "Mountain dusk", css: "linear-gradient(180deg,#4a3a6b,#c98a7a 58%,#3a4a3a)" },
  { id: "meadow", name: "Sunny meadow", css: "linear-gradient(180deg,#6db3e8,#f6e3a0 58%,#6d9a52)" },
  { id: "aurora", name: "Aurora night", css: "linear-gradient(180deg,#100b2e,#2e7a6b 58%,#1d2e1d)" },
];
