// calendar.ts — helpers for the Calendar time-grid.
// Pure functions, unit-tested in tests/calendar.test.mjs.

import type { CalEvent } from "./store";

// Local date helpers (mirrors store.ts) so this module stays importable
// by both Next/TypeScript and the Node test runner.
const fromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (key: string, n: number) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const EVENT_COLORS = [
  { id: "sage", label: "Sage", bg: "#DCE8D2", ink: "#33402E", edge: "#7A9A6E" },
  { id: "terracotta", label: "Terracotta", bg: "#F3DCCB", ink: "#5C3820", edge: "#C58F70" },
  { id: "sky", label: "Sky", bg: "#D8E6EF", ink: "#2C4356", edge: "#7FA3BC" },
  { id: "plum", label: "Plum", bg: "#E8DCEC", ink: "#4A3355", edge: "#A98BB5" },
  { id: "gold", label: "Gold", bg: "#F5E7C3", ink: "#5C4A1E", edge: "#C9A84C" },
  { id: "rose", label: "Rose", bg: "#F6DDE0", ink: "#5C2E36", edge: "#C98A94" },
] as const;

export function eventColor(id?: string) {
  return EVENT_COLORS.find((c) => c.id === id) ?? EVENT_COLORS[0];
}

export const fmtTime = (min: number) => {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h24 < 12 ? "am" : "pm";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return m ? `${h}:${String(m).padStart(2, "0")}${suffix}` : `${h}${suffix}`;
};

export const snap30 = (min: number) =>
  Math.min(1410, Math.max(0, Math.round(min / 30) * 30));

export function eventsForDay(events: CalEvent[], dateKey: string) {
  return events
    .filter((e) => e.date === dateKey)
    .sort((a, b) => a.startMin - b.startMin);
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5, saturday: 6, sat: 6,
};

/**
 * Quick-add parsing: "Dentist Tuesday 9am", "gym tomorrow 7:30am",
 * "Deep work 2pm for 90 min", "Call mom today 6pm".
 * Returns null when no title remains.
 */
export function parseQuickEvent(
  text: string,
  todayKey: string,
): { title: string; date: string; startMin: number; durationMin: number } | null {
  let rest = ` ${text.trim()} `;
  if (!rest.trim()) return null;
  let date = todayKey;
  let startMin = 9 * 60;
  let durationMin = 60;

  const dur = rest.match(/\bfor\s+(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|min|mins|minute|minutes)\b/i);
  if (dur) {
    const n = parseFloat(dur[1]);
    durationMin = dur[2].startsWith("h") ? Math.round(n * 60) : Math.round(n);
    rest = rest.replace(dur[0], " ");
  }

  const time = rest.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i)
    ?? rest.match(/\b(\d{1,2}):(\d{2})\b/);
  if (time) {
    let h = parseInt(time[1], 10);
    const m = time[2] ? parseInt(time[2], 10) : 0;
    const ap = time[3]?.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    startMin = Math.min(1439, h * 60 + m);
    rest = rest.replace(time[0], " ");
  }

  const lower = rest.toLowerCase();
  if (/\btomorrow\b/.test(lower)) {
    date = addDays(todayKey, 1);
    rest = rest.replace(/\btomorrow\b/i, " ");
  } else if (/\btoday\b/.test(lower)) {
    rest = rest.replace(/\btoday\b/i, " ");
  } else {
    for (const [name, dow] of Object.entries(WEEKDAYS)) {
      const re = new RegExp(`\\b${name}\\b`, "i");
      if (re.test(rest)) {
        const todayDow = fromKey(todayKey).getDay();
        let delta = (dow - todayDow + 7) % 7;
        if (delta === 0) delta = 7; // "Tuesday" on a Tuesday means next week
        date = addDays(todayKey, delta);
        rest = rest.replace(re, " ");
        break;
      }
    }
  }

  const title = rest.replace(/\s+/g, " ").trim().replace(/^(on|at)\s+/i, "");
  if (!title) return null;
  return { title, date, startMin, durationMin: Math.max(15, durationMin) };
}
