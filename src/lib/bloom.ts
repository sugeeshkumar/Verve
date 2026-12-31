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
  const title = t.replace(/\s+/g, " ").replace(/\s+at$/i, "").trim();
  return title ? { title: title[0].toUpperCase() + title.slice(1), date, startMin } : null;
}

export const bloomCounts = (b: BloomState) => ({
  happiness: b.happiness.length,
  sealedLetters: b.letters.filter((l) => !l.openedAt).length,
  jars: b.savingsJars.length,
});
