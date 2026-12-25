// ─────────────────────────────────────────────────────────────────────────────
// store.ts — the ONLY place that knows where data lives.
//
// v1 is local-first: everything is one JSON object in localStorage.
// To add cloud sync / sharing later, reimplement load()/save() against
// Supabase (or any API) and keep the PlannerState shape — the UI won't change.
// ─────────────────────────────────────────────────────────────────────────────

export type ThemeId = "meadow" | "coral" | "koi" | "night" | "christmas";

export interface Habit {
  id: string;
  name: string;
  icon: string;
  xp: number;
}

export interface DayEntry {
  mood: number | null; // 1..5
  energy: number | null; // 1..5
  water: number; // glasses
  sleepMinutes: number | null;
  goodThings: [string, string, string];
  journal: string;
  doneHabits: string[]; // habit ids completed that day
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  target: string; // free text, e.g. "Dec 2027"
  milestones: Milestone[];
}

export interface Book {
  id: string;
  title: string;
  author: string;
  status: "want" | "reading" | "finished";
}

export interface MoneyEntry {
  id: string;
  date: string; // yyyy-mm-dd
  label: string;
  amount: number;
  type: "in" | "out" | "save";
}

export interface Settings {
  name: string;
  themeMode: "auto" | "fixed";
  fixedTheme: ThemeId;
  waterGoal: number;
  previewHour: number | null; // dev/preview override for time-of-day
}

export interface PlannerState {
  version: 1;
  settings: Settings;
  habits: Habit[];
  days: Record<string, DayEntry>; // key: yyyy-mm-dd
  goals: Goal[];
  books: Book[];
  money: MoneyEntry[];
}

const KEY = "cozy-planner-v1";

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const emptyDay = (): DayEntry => ({
  mood: null,
  energy: null,
  water: 0,
  sleepMinutes: null,
  goodThings: ["", "", ""],
  journal: "",
  doneHabits: [],
});

export const defaultState = (): PlannerState => ({
  version: 1,
  settings: {
    name: "Sugeesh",
    themeMode: "auto",
    fixedTheme: "meadow",
    waterGoal: 8,
    previewHour: null,
  },
  habits: [
    { id: uid(), name: "Morning light", icon: "🌤️", xp: 10 },
    { id: uid(), name: "Move / walk", icon: "🚶", xp: 15 },
    { id: uid(), name: "Deep work block", icon: "🎯", xp: 20 },
    { id: uid(), name: "Read a few pages", icon: "📖", xp: 10 },
    { id: uid(), name: "Tidy one small thing", icon: "🧺", xp: 5 },
    { id: uid(), name: "No phone before bed", icon: "🌙", xp: 10 },
  ],
  days: {},
  goals: [],
  books: [],
  money: [],
});

export function load(): PlannerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as PlannerState;
    if (parsed.version !== 1) return defaultState();
    // merge with defaults so older saves never crash on new fields
    const d = defaultState();
    return {
      ...d,
      ...parsed,
      settings: { ...d.settings, ...parsed.settings },
    };
  } catch {
    return defaultState();
  }
}

export function save(state: PlannerState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full / private mode — fail silently, UI keeps working in-memory
  }
}

// ── dates ────────────────────────────────────────────────────────────────────
// A planner day rolls over at 4am, not midnight, so a late-night journal
// entry still belongs to "today".
export function plannerDate(now = new Date()): string {
  const d = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  return toKey(d);
}

export function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

// ── XP & levels ──────────────────────────────────────────────────────────────
export const LEVELS: { name: string; xp: number }[] = [
  { name: "Seedling", xp: 0 },
  { name: "Sprout", xp: 100 },
  { name: "Meadow", xp: 300 },
  { name: "Grove", xp: 700 },
  { name: "Wildwood", xp: 1500 },
  { name: "Elderwood", xp: 3000 },
];

export function totalXp(state: PlannerState): number {
  const xpById = new Map(state.habits.map((h) => [h.id, h.xp]));
  let total = 0;
  for (const day of Object.values(state.days)) {
    for (const id of day.doneHabits) total += xpById.get(id) ?? 10;
  }
  return total;
}

export function levelFor(xp: number) {
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = null;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].xp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }
  const progress = next
    ? (xp - current.xp) / (next.xp - current.xp)
    : 1;
  return { current, next, progress };
}

// ── themes ───────────────────────────────────────────────────────────────────
export const THEMES: { id: ThemeId; name: string; hint: string }[] = [
  { id: "meadow", name: "Meadow", hint: "morning light" },
  { id: "coral", name: "Coral reef", hint: "underwater calm" },
  { id: "koi", name: "Koi pond", hint: "golden evening" },
  { id: "night", name: "Night sky", hint: "stars & aurora" },
  { id: "christmas", name: "Christmas village", hint: "fairy lights" },
];

export function themeForHour(hour: number): ThemeId {
  if (hour >= 5 && hour < 11) return "meadow";
  if (hour >= 11 && hour < 16) return "coral";
  if (hour >= 16 && hour < 20) return "koi";
  return "night";
}

export function greetingForHour(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Good night";
}
