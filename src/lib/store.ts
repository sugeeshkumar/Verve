// ─────────────────────────────────────────────────────────────────────────────
// store.ts — the ONLY place that knows where data lives.
//
// Local-first: everything is one JSON object in localStorage under the
// original key `cozy-planner-v1` (the key never changes — renaming it would
// orphan existing data). The schema inside is versioned; validateAndMigrate()
// upgrades older data additively.
//
// Data-safety rules (Phase 1):
//  • Corrupt/unrecognised data is NEVER overwritten automatically. load()
//    reports it and the UI pauses saving until the user decides.
//  • Before a migration writes anything, the original raw JSON is copied to
//    a one-time backup key.
//  • Import is deep-validated; v1 exports remain importable forever.
// ─────────────────────────────────────────────────────────────────────────────

export type ThemeId = "meadow" | "coral" | "koi" | "night" | "christmas";

export interface Habit { id: string; name: string; icon: string; xp: number; }

export interface DayEntry {
  mood: number | null;
  energy: number | null;
  water: number;
  sleepMinutes: number | null;
  goodThings: [string, string, string];
  journal: string;
  doneHabits: string[];
  /** XP snapshot at completion time; history stays immutable. */
  habitXp?: Record<string, number>;
  focus?: string; // v2
}

export interface Milestone { id: string; title: string; done: boolean; }
export interface Goal {
  id: string; title: string; target: string; milestones: Milestone[];
  archived?: boolean; // v2
  targetDate?: string; // Phase E, additive: YYYY-MM-DD
}
export interface Book {
  id: string; title: string; author: string;
  status: "want" | "reading" | "finished";
  progress?: number; rating?: number | null; notes?: string; cover?: string; // v2
  // Phase A (reference bookshelf) — all additive/optional, old data loads fine:
  spineColor?: string;   // manual spine colour (palette id in lib/books.ts)
  pages?: number;        // total pages, when known (page-based progress)
  currentPage?: number;  // current page, when known
  finishedAt?: string;   // YYYY-MM-DD the book was finished
}
export interface MoneyEntry {
  id: string; date: string; label: string; amount: number;
  type: "in" | "out" | "save"; category?: string; // v2
}
export interface Skill {
  id: string; name: string;
  sessions: { id: string; date: string; minutes: number; note: string }[];
  icon?: string; targetMinutes?: number; // v2, Phase 4
}
export interface Plan {
  id: string; title: string; date: string; note: string; done: boolean;
  repeatYearly?: boolean; // Phase E, additive (birthdays, anniversaries)
}
export interface QuickTask { id: string; title: string; done: boolean; }
export interface CalEvent {
  id: string; title: string; date: string; // YYYY-MM-DD
  startMin: number;      // minutes from midnight
  durationMin: number;
  color?: string;        // palette id (lib/calendar.ts)
  done?: boolean;
}

export interface Note {
  id: string; title: string; body: string;
  createdAt: string; updatedAt: string; // ISO timestamps
  date?: string; // optional day-note link YYYY-MM-DD
}
// ── Gym mini-app slice (Phase G1, additive) ─────────────────────────────────
// Routines/sessions/body-weight/goals for the /gym experience. Empty for
// all pre-Gym data; old backups import unchanged and gain an empty gym.
export interface GymExercisePlan {
  id: string; name: string; sets: number;
  reps: number; // 0 = blank (fill in as you train)
  exerciseId?: string; // library catalogue id, when linked
  note?: string;
}
export interface GymRoutine {
  id: string; name: string; exercises: GymExercisePlan[];
  focus?: string; seedKey?: string; // seedKey = idempotent plan seeding
}
export interface GymCustomExercise {
  id: string; name: string;
  primary: string; secondary: string[]; equipment: string; note?: string;
}
export interface GymSetLog { reps: number; weightKg: number; done: boolean; warmup?: boolean; }
export interface GymSessionEntry {
  exercise: string; sets: GymSetLog[];
  exerciseId?: string; // G3: library catalogue id, when linked
}
export interface GymSession {
  id: string; date: string; // YYYY-MM-DD
  title: string; routineId?: string; entries: GymSessionEntry[];
  durationMin?: number; // G3: logger sessions record how long they took
}
// G3: in-progress logger session. Lives in the gym slice so it survives
// reload and rides along in export/import; finishing converts it into a
// GymSession and clears it. Rest timer is timestamp-based (restEndsAt)
// so backgrounding the tab doesn't drift it.
export interface GymActiveEntry {
  id: string; exercise: string;
  exerciseId?: string; note?: string;
  targetSets?: number; targetReps?: number; // 0/absent = blank
  skipped?: boolean;
  sets: GymSetLog[];
}
export interface GymActiveSession {
  id: string; title: string; routineId?: string;
  date: string; // YYYY-MM-DD the session started
  startedAt: number; // epoch ms
  entries: GymActiveEntry[];
  restEndsAt?: number; // epoch ms, absent = no timer running
  restTotalSeconds?: number;
}
export interface GymBodyWeight { id: string; date: string; kg: number; }
// Cardio (additive): duration-based work, kept out of strength sets so
// volume/PR maths stay honest. kind is a catalogue key or "custom".
export interface GymCardio {
  id: string; date: string; // YYYY-MM-DD
  kind: string; label: string;
  minutes: number;
  distanceKm?: number;
  calories?: number;
}
// G4: goal kinds. exercise/frequency/bodyweight progress is derived
// from real logged data; manual keeps the original current/target.
// Older goals have no kind and load as manual.
export type GymGoalKind = "exercise" | "frequency" | "bodyweight" | "manual";
export interface GymGoal {
  id: string; title: string; target: number; current: number; unit: string;
  kind?: GymGoalKind;
  exerciseId?: string; exerciseName?: string; // kind=exercise
  start?: number; // kind=bodyweight: kg when the goal was set (direction)
}
export interface GymSettings {
  units: "kg" | "lb"; // display/input only — storage stays kg
  restSeconds: number;
  modelView?: "front" | "back"; // legacy 3D view setting, kept for old backups
}
export interface GymState {
  routines: GymRoutine[];
  sessions: GymSession[];
  bodyWeight: GymBodyWeight[];
  goals: GymGoal[];
  settings: GymSettings;
  customExercises: GymCustomExercise[]; // G2, additive
  weekPlan: (string | null)[]; // G2: routineId per Mon..Sun, null = rest
  rotationNextId?: string; // G2: next routine in rotation pointer
  activeSession?: GymActiveSession; // G3: in-progress logger session
  cardio: GymCardio[]; // additive, older data loads []
  exerciseNotes: Record<string, string>; // additive: user note per exercise id / normalised name
}
export const emptyGym = (): GymState => ({
  routines: [], sessions: [], bodyWeight: [], goals: [],
  settings: { units: "kg", restSeconds: 90 },
  customExercises: [], weekPlan: [null, null, null, null, null, null, null], cardio: [],
  exerciseNotes: {},
});

// ── Bloom rooms slice (additive) ───────────────────────────────────────────
export interface ReadingSession { id: string; bookId: string; date: string; pages: number; minutes: number; note: string; }
export interface HappinessNote { id: string; date: string; text: string; }
export interface FutureLetter { id: string; createdAt: string; openDate: string; title: string; body: string; openedAt?: string; }
export interface SavingsJar { id: string; name: string; target: number; saved: number; icon: string; }
export interface Medication { id: string; name: string; time: string; tabletsLeft: number; perDose: number; }
export interface MedLog { id: string; medId: string; date: string; }
export interface PackingItem { id: string; label: string; done: boolean; }
export interface Trip { id: string; destination: string; startDate: string; endDate: string; packing: PackingItem[]; }
export interface Chore { id: string; name: string; recurrence: "daily" | "weekly"; weekday: number; lastDone?: string; }
export interface AgendaSticker { id: string; date: string; emoji: string; text: string; }
export interface VisionCard { id: string; title: string; emoji: string; text: string; color: string; imageUrl?: string; }
export interface BloomState {
  readingJournal: ReadingSession[];
  happiness: HappinessNote[];
  letters: FutureLetter[];
  savingsJars: SavingsJar[];
  lampOn: boolean;
  medications: Medication[]; medLog: MedLog[]; trips: Trip[]; chores: Chore[];
  stickers: AgendaSticker[]; vision: VisionCard[];
  palette: string; landscape: string;
}
export const emptyBloom = (): BloomState => ({ readingJournal: [], happiness: [], letters: [], savingsJars: [], lampOn: true,
  medications: [], medLog: [], trips: [], chores: [], stickers: [], vision: [], palette: "luminous", landscape: "garden" });

export interface Settings {
  name: string;
  themeMode: "auto" | "fixed";
  fixedTheme: ThemeId;
  waterGoal: number;
  // previewHour lived here in v1; v2 keeps it session-only. Migration strips it.
}

export interface PlannerState {
  version: 2;
  settings: Settings;
  habits: Habit[];
  days: Record<string, DayEntry>;
  goals: Goal[];
  books: Book[];
  money: MoneyEntry[];
  skills: Skill[]; // v2
  plans: Plan[]; // v2
  quickTasks: QuickTask[]; // v2, additive — older data loads with []
  events: CalEvent[]; // Calendar phase, additive — older data loads with []
  notes: Note[]; // Notebook phase, additive — older data loads with []
  gym: GymState; // Gym mini-app (G1), additive — older data loads empty
  bloom: BloomState; // Bloom rooms, additive — older data loads empty
}

export const STORAGE_KEY = "cozy-planner-v1";
export const BACKUP_KEY = "cozy-planner-v1-pre-migration-backup";

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const emptyDay = (): DayEntry => ({
  mood: null, energy: null, water: 0, sleepMinutes: null,
  goodThings: ["", "", ""], journal: "", doneHabits: [],
});

export const defaultState = (): PlannerState => ({
  version: 2,
  settings: { name: "Sugeesh", themeMode: "auto", fixedTheme: "meadow", waterGoal: 8 },
  habits: [
    { id: uid(), name: "Morning light", icon: "🌤️", xp: 10 },
    { id: uid(), name: "Move / walk", icon: "🚶", xp: 15 },
    { id: uid(), name: "Deep work block", icon: "🎯", xp: 20 },
    { id: uid(), name: "Read a few pages", icon: "📖", xp: 10 },
    { id: uid(), name: "Tidy one small thing", icon: "🧺", xp: 5 },
    { id: uid(), name: "No phone before bed", icon: "🌙", xp: 10 },
  ],
  days: {}, goals: [], books: [], money: [], skills: [], plans: [], quickTasks: [], events: [], notes: [], gym: emptyGym(), bloom: emptyBloom(),
});

// ── validation + migration ───────────────────────────────────────────────────
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const THEME_IDS: ThemeId[] = ["meadow", "coral", "koi", "night", "christmas"];

export type ValidationResult =
  | { ok: true; state: PlannerState; migratedFrom: 1 | 2 }
  | { ok: false; errors: string[] };

export function validateAndMigrate(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ["Not a planner data object."] };
  const version = input.version;
  if (version !== 1 && version !== 2)
    return { ok: false, errors: [`Unsupported data version: ${String(version)}`] };

  const s = isObj(input.settings) ? input.settings : {};
  const settings: Settings = {
    name: isStr(s.name) && s.name.trim() ? s.name : "Sugeesh",
    themeMode: s.themeMode === "fixed" ? "fixed" : "auto",
    fixedTheme: THEME_IDS.includes(s.fixedTheme as ThemeId) ? (s.fixedTheme as ThemeId) : "meadow",
    waterGoal: isNum(s.waterGoal) && s.waterGoal > 0 ? Math.round(s.waterGoal) : 8,
  };

  const habits: Habit[] = [];
  if (!Array.isArray(input.habits)) errors.push("habits is not a list.");
  else for (const h of input.habits) {
    if (isObj(h) && isStr(h.id) && isStr(h.name))
      habits.push({ id: h.id, name: h.name, icon: isStr(h.icon) ? h.icon : "🌱", xp: isNum(h.xp) ? h.xp : 10 });
    else errors.push("A habit entry is malformed.");
  }

  const days: Record<string, DayEntry> = {};
  if (!isObj(input.days)) errors.push("days is not an object.");
  else for (const [key, raw] of Object.entries(input.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isObj(raw)) {
      errors.push(`Day "${key}" is malformed.`); continue;
    }
    const gt = Array.isArray(raw.goodThings) ? raw.goodThings : [];
    const habitXp: Record<string, number> = {};
    if (isObj(raw.habitXp))
      for (const [id, xp] of Object.entries(raw.habitXp)) if (isNum(xp)) habitXp[id] = xp;
    days[key] = {
      mood: isNum(raw.mood) ? Math.min(5, Math.max(1, Math.round(raw.mood))) : null,
      energy: isNum(raw.energy) ? Math.min(5, Math.max(1, Math.round(raw.energy))) : null,
      water: isNum(raw.water) ? raw.water : 0,
      sleepMinutes: isNum(raw.sleepMinutes) ? raw.sleepMinutes : null,
      goodThings: [isStr(gt[0]) ? gt[0] : "", isStr(gt[1]) ? gt[1] : "", isStr(gt[2]) ? gt[2] : ""],
      journal: isStr(raw.journal) ? raw.journal : "",
      doneHabits: Array.isArray(raw.doneHabits) ? raw.doneHabits.filter(isStr) : [],
      ...(Object.keys(habitXp).length ? { habitXp } : {}),
      ...(isStr(raw.focus) ? { focus: raw.focus } : {}),
    };
  }

  const goals: Goal[] = [];
  if (input.goals !== undefined && !Array.isArray(input.goals)) errors.push("goals is not a list.");
  else for (const g of (input.goals as unknown[]) ?? []) {
    if (isObj(g) && isStr(g.id) && isStr(g.title)) {
      goals.push({
        id: g.id, title: g.title, target: isStr(g.target) ? g.target : "",
        milestones: (Array.isArray(g.milestones) ? g.milestones : [])
          .filter((m): m is Record<string, unknown> => isObj(m) && isStr(m.title))
          .map((m) => ({ id: isStr(m.id) ? m.id : uid(), title: m.title as string, done: m.done === true })),
        ...(g.archived === true ? { archived: true } : {}),
        ...(isStr(g.targetDate) && /^\d{4}-\d{2}-\d{2}$/.test(g.targetDate)
          ? { targetDate: g.targetDate } : {}),
      });
    } else errors.push("A goal entry is malformed.");
  }

  const books: Book[] = [];
  if (input.books !== undefined && !Array.isArray(input.books)) errors.push("books is not a list.");
  else for (const b of (input.books as unknown[]) ?? []) {
    if (isObj(b) && isStr(b.id) && isStr(b.title)) {
      books.push({
        id: b.id, title: b.title, author: isStr(b.author) ? b.author : "",
        status: b.status === "reading" || b.status === "finished" ? b.status : "want",
        ...(isNum(b.progress) ? { progress: Math.min(100, Math.max(0, b.progress)) } : {}),
        ...(isNum(b.rating) ? { rating: Math.min(5, Math.max(1, Math.round(b.rating))) } : {}),
        ...(isStr(b.notes) ? { notes: b.notes } : {}),
        ...(isStr(b.cover) ? { cover: b.cover } : {}),
        ...(isStr(b.spineColor) ? { spineColor: b.spineColor } : {}),
        ...(isNum(b.pages) && b.pages > 0 ? { pages: Math.round(b.pages) } : {}),
        ...(isNum(b.currentPage) && b.currentPage >= 0
          ? { currentPage: Math.min(Math.round(b.currentPage),
              isNum(b.pages) && b.pages > 0 ? Math.round(b.pages) : Math.round(b.currentPage)) }
          : {}),
        ...(isStr(b.finishedAt) && /^\d{4}-\d{2}-\d{2}$/.test(b.finishedAt)
          ? { finishedAt: b.finishedAt } : {}),
      });
    } else errors.push("A book entry is malformed.");
  }

  const money: MoneyEntry[] = [];
  if (input.money !== undefined && !Array.isArray(input.money)) errors.push("money is not a list.");
  else for (const m of (input.money as unknown[]) ?? []) {
    if (isObj(m) && isStr(m.id) && isStr(m.label) && isNum(m.amount)) {
      money.push({
        id: m.id, date: isStr(m.date) ? m.date : "", label: m.label, amount: m.amount,
        type: m.type === "in" || m.type === "save" ? m.type : "out",
        ...(isStr(m.category) ? { category: m.category } : {}),
      });
    } else errors.push("A money entry is malformed.");
  }

  const skills: Skill[] = [];
  if (Array.isArray(input.skills)) for (const sk of input.skills) {
    if (isObj(sk) && isStr(sk.id) && isStr(sk.name)) {
      skills.push({
        id: sk.id, name: sk.name,
        ...(isStr(sk.icon) ? { icon: sk.icon } : {}),
        ...(isNum(sk.targetMinutes) && sk.targetMinutes > 0 ? { targetMinutes: sk.targetMinutes } : {}),
        sessions: (Array.isArray(sk.sessions) ? sk.sessions : [])
          .filter((x): x is Record<string, unknown> => isObj(x))
          .map((x) => ({
            id: isStr(x.id) ? x.id : uid(), date: isStr(x.date) ? x.date : "",
            minutes: isNum(x.minutes) ? x.minutes : 0, note: isStr(x.note) ? x.note : "",
          })),
      });
    }
  }

  const plans: Plan[] = [];
  if (Array.isArray(input.plans)) for (const p of input.plans) {
    if (isObj(p) && isStr(p.id) && isStr(p.title))
      plans.push({
        id: p.id, title: p.title, date: isStr(p.date) ? p.date : "",
        note: isStr(p.note) ? p.note : "", done: p.done === true,
        ...(p.repeatYearly === true ? { repeatYearly: true } : {}),
      });
  }

  const quickTasks: QuickTask[] = [];
  if (Array.isArray(input.quickTasks)) for (const t of input.quickTasks) {
    if (isObj(t) && isStr(t.id) && isStr(t.title) && t.title.trim())
      quickTasks.push({ id: t.id, title: t.title, done: t.done === true });
  }

  const events: CalEvent[] = [];
  if (Array.isArray(input.events)) for (const e of input.events) {
    if (isObj(e) && isStr(e.id) && isStr(e.title) && e.title.trim() && isStr(e.date)) {
      events.push({
        id: e.id, title: e.title, date: e.date,
        startMin: isNum(e.startMin) ? Math.min(1439, Math.max(0, Math.round(e.startMin))) : 540,
        durationMin: isNum(e.durationMin) ? Math.min(720, Math.max(15, Math.round(e.durationMin))) : 60,
        ...(isStr(e.color) ? { color: e.color } : {}),
        ...(e.done === true ? { done: true } : {}),
      });
    }
  }

  const notes: Note[] = [];
  if (Array.isArray(input.notes)) for (const n of input.notes) {
    if (isObj(n) && isStr(n.id) && (isStr(n.title) || isStr(n.body))) {
      notes.push({
        id: n.id,
        title: isStr(n.title) ? n.title : "",
        body: isStr(n.body) ? n.body : "",
        createdAt: isStr(n.createdAt) ? n.createdAt : new Date(0).toISOString(),
        updatedAt: isStr(n.updatedAt) ? n.updatedAt : (isStr(n.createdAt) ? n.createdAt : new Date(0).toISOString()),
        ...(isStr(n.date) && n.date ? { date: n.date } : {}),
      });
    }
  }

  // Gym slice: additive + sanitising (like notes/events) — malformed
  // entries are dropped/clamped, never a reason to reject the whole backup.
  const gym = emptyGym();
  if (isObj(input.gym)) {
    const g = input.gym;
    if (Array.isArray(g.routines)) for (const r of g.routines) {
      if (isObj(r) && isStr(r.id) && isStr(r.name) && r.name.trim()) {
        gym.routines.push({
          id: r.id, name: r.name,
          ...(isStr(r.focus) && r.focus ? { focus: r.focus } : {}),
          ...(isStr(r.seedKey) && r.seedKey ? { seedKey: r.seedKey } : {}),
          exercises: (Array.isArray(r.exercises) ? r.exercises : [])
            .filter((e): e is Record<string, unknown> => isObj(e) && isStr(e.name) && (e.name as string).trim() !== "")
            .map((e) => ({
              id: isStr(e.id) ? e.id : uid(), name: e.name as string,
              sets: isNum(e.sets) ? Math.min(20, Math.max(1, Math.round(e.sets))) : 3,
              reps: isNum(e.reps) ? Math.min(100, Math.max(0, Math.round(e.reps))) : 0,
              ...(isStr(e.exerciseId) && e.exerciseId ? { exerciseId: e.exerciseId } : {}),
              ...(isStr(e.note) && e.note ? { note: e.note } : {}),
            })),
        });
      }
    }
    if (Array.isArray(g.sessions)) for (const ses of g.sessions) {
      if (isObj(ses) && isStr(ses.id) && isStr(ses.date) && /^\d{4}-\d{2}-\d{2}$/.test(ses.date)) {
        gym.sessions.push({
          id: ses.id, date: ses.date,
          title: isStr(ses.title) ? ses.title : "Workout",
          ...(isStr(ses.routineId) ? { routineId: ses.routineId } : {}),
          ...(isNum(ses.durationMin) && ses.durationMin > 0
            ? { durationMin: Math.min(1440, Math.round(ses.durationMin)) } : {}),
          entries: (Array.isArray(ses.entries) ? ses.entries : [])
            .filter((e): e is Record<string, unknown> => isObj(e) && isStr(e.exercise))
            .map((e) => ({
              exercise: e.exercise as string,
              ...(isStr(e.exerciseId) && e.exerciseId ? { exerciseId: e.exerciseId } : {}),
              sets: (Array.isArray(e.sets) ? e.sets : [])
                .filter((x): x is Record<string, unknown> => isObj(x))
                .map((x) => ({
                  reps: isNum(x.reps) ? Math.min(1000, Math.max(0, Math.round(x.reps))) : 0,
                  weightKg: isNum(x.weightKg) ? Math.min(1000, Math.max(0, x.weightKg)) : 0,
                  done: x.done === true,
                  ...(x.warmup === true ? { warmup: true } : {}),
                })),
            })),
        });
      }
    }
    if (Array.isArray(g.bodyWeight)) for (const b of g.bodyWeight) {
      if (isObj(b) && isStr(b.id) && isStr(b.date)
          && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && isNum(b.kg) && b.kg > 0)
        gym.bodyWeight.push({
          id: b.id, date: b.date,
          kg: Math.round(Math.min(500, b.kg) * 10) / 10,
        });
    }
    gym.bodyWeight.sort((a, b) => a.date.localeCompare(b.date));
    if (Array.isArray(g.goals)) for (const gl of g.goals) {
      if (isObj(gl) && isStr(gl.id) && isStr(gl.title) && gl.title.trim()) {
        const kind = (["exercise", "frequency", "bodyweight", "manual"] as const)
          .find((k) => k === gl.kind);
        gym.goals.push({
          id: gl.id, title: gl.title.slice(0, 120),
          target: isNum(gl.target) ? Math.min(100000, Math.max(0, gl.target)) : 0,
          current: isNum(gl.current) ? Math.min(100000, Math.max(0, gl.current)) : 0,
          unit: isStr(gl.unit) ? gl.unit.slice(0, 16) : "kg",
          ...(kind ? { kind } : {}),
          ...(isStr(gl.exerciseId) && gl.exerciseId ? { exerciseId: gl.exerciseId } : {}),
          ...(isStr(gl.exerciseName) && gl.exerciseName.trim()
            ? { exerciseName: gl.exerciseName.slice(0, 120) } : {}),
          ...(isNum(gl.start) && gl.start > 0
            ? { start: Math.min(500, gl.start) } : {}),
        });
      }
    }
    if (Array.isArray(g.customExercises)) for (const c of g.customExercises) {
      if (isObj(c) && isStr(c.id) && isStr(c.name) && c.name.trim() && isStr(c.primary))
        gym.customExercises.push({
          id: c.id, name: c.name, primary: c.primary,
          secondary: (Array.isArray(c.secondary) ? c.secondary : [])
            .filter((x): x is string => isStr(x)),
          equipment: isStr(c.equipment) ? c.equipment : "",
          ...(isStr(c.note) && c.note ? { note: c.note } : {}),
        });
    }
    if (Array.isArray(g.weekPlan))
      gym.weekPlan = Array.from({ length: 7 }, (_, i) => {
        const v = (g.weekPlan as unknown[])[i];
        return isStr(v) && gym.routines.some((r) => r.id === v) ? v : null;
      });
    if (isStr(g.rotationNextId) && gym.routines.some((r) => r.id === g.rotationNextId))
      gym.rotationNextId = g.rotationNextId;
    if (isObj(g.activeSession)) {
      const a = g.activeSession;
      const clampSet = (x: Record<string, unknown>): GymSetLog => ({
        reps: isNum(x.reps) ? Math.min(1000, Math.max(0, Math.round(x.reps))) : 0,
        weightKg: isNum(x.weightKg) ? Math.min(1000, Math.max(0, x.weightKg)) : 0,
        done: x.done === true,
        ...(x.warmup === true ? { warmup: true } : {}),
      });
      if (isStr(a.id) && isStr(a.date) && /^\d{4}-\d{2}-\d{2}$/.test(a.date)
          && isNum(a.startedAt) && a.startedAt > 0) {
        gym.activeSession = {
          id: a.id,
          title: isStr(a.title) && a.title.trim() ? a.title : "Workout",
          ...(isStr(a.routineId) ? { routineId: a.routineId } : {}),
          date: a.date,
          startedAt: a.startedAt,
          entries: (Array.isArray(a.entries) ? a.entries : [])
            .filter((e): e is Record<string, unknown> =>
              isObj(e) && isStr(e.exercise) && (e.exercise as string).trim() !== "")
            .map((e) => ({
              id: isStr(e.id) ? e.id : uid(),
              exercise: e.exercise as string,
              ...(isStr(e.exerciseId) && e.exerciseId ? { exerciseId: e.exerciseId } : {}),
              ...(isStr(e.note) && e.note ? { note: e.note } : {}),
              ...(isNum(e.targetSets) ? { targetSets: Math.min(20, Math.max(1, Math.round(e.targetSets))) } : {}),
              ...(isNum(e.targetReps) ? { targetReps: Math.min(100, Math.max(0, Math.round(e.targetReps))) } : {}),
              ...(e.skipped === true ? { skipped: true } : {}),
              sets: (Array.isArray(e.sets) ? e.sets : [])
                .filter((x): x is Record<string, unknown> => isObj(x))
                .map(clampSet),
            })),
          ...(isNum(a.restEndsAt) && a.restEndsAt > 0 ? { restEndsAt: a.restEndsAt } : {}),
          ...(isNum(a.restTotalSeconds) && a.restTotalSeconds > 0
            ? { restTotalSeconds: Math.min(3600, Math.round(a.restTotalSeconds)) } : {}),
        };
      }
    }
    if (Array.isArray(g.cardio)) for (const c of g.cardio) {
      if (isObj(c) && isStr(c.id) && isStr(c.date)
          && /^\d{4}-\d{2}-\d{2}$/.test(c.date)
          && isNum(c.minutes) && c.minutes > 0)
        gym.cardio.push({
          id: c.id, date: c.date,
          kind: isStr(c.kind) && c.kind ? c.kind.slice(0, 32) : "custom",
          label: isStr(c.label) && c.label.trim() ? c.label.slice(0, 80) : "Cardio",
          minutes: Math.min(1440, Math.round(c.minutes)),
          ...(isNum(c.distanceKm) && c.distanceKm > 0
            ? { distanceKm: Math.min(1000, Math.round(c.distanceKm * 100) / 100) } : {}),
          ...(isNum(c.calories) && c.calories > 0
            ? { calories: Math.min(20000, Math.round(c.calories)) } : {}),
        });
    }
    gym.cardio.sort((a, b) => a.date.localeCompare(b.date));
    if (isObj(g.exerciseNotes)) {
      for (const [key, value] of Object.entries(g.exerciseNotes).slice(0, 500)) {
        if (key.trim() && isStr(value) && value.trim())
          gym.exerciseNotes[key.slice(0, 120)] = value.trim().slice(0, 240);
      }
    }
    if (isObj(g.settings)) {
      gym.settings = {
        units: g.settings.units === "lb" ? "lb" : "kg",
        restSeconds: isNum(g.settings.restSeconds)
          ? Math.min(600, Math.max(15, Math.round(g.settings.restSeconds))) : 90,
        ...(g.settings.modelView === "back" ? { modelView: "back" as const } : {}),
      };
    }
  }

  const bloom = emptyBloom();
  if (isObj(input.bloom)) {
    const b = input.bloom;
    const dateOk = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (Array.isArray(b.readingJournal)) for (const r of b.readingJournal) {
      if (isObj(r) && isStr(r.id) && isStr(r.bookId) && dateOk(r.date))
        bloom.readingJournal.push({ id: r.id, bookId: r.bookId, date: r.date,
          pages: isNum(r.pages) ? Math.min(10000, Math.max(0, Math.round(r.pages))) : 0,
          minutes: isNum(r.minutes) ? Math.min(1440, Math.max(0, Math.round(r.minutes))) : 0,
          note: isStr(r.note) ? r.note.slice(0, 500) : "" });
    }
    if (Array.isArray(b.happiness)) for (const h of b.happiness) {
      if (isObj(h) && isStr(h.id) && dateOk(h.date) && isStr(h.text) && h.text.trim())
        bloom.happiness.push({ id: h.id, date: h.date, text: h.text.trim().slice(0, 500) });
    }
    if (Array.isArray(b.letters)) for (const l of b.letters) {
      if (isObj(l) && isStr(l.id) && dateOk(l.openDate) && isStr(l.body) && l.body.trim())
        bloom.letters.push({ id: l.id, createdAt: dateOk(l.createdAt) ? l.createdAt : l.openDate,
          openDate: l.openDate, title: isStr(l.title) ? l.title.slice(0, 120) : "Dear future me",
          body: l.body.slice(0, 10000),
          ...(dateOk(l.openedAt) ? { openedAt: l.openedAt } : {}) });
    }
    if (Array.isArray(b.savingsJars)) for (const j of b.savingsJars) {
      if (isObj(j) && isStr(j.id) && isStr(j.name) && j.name.trim())
        bloom.savingsJars.push({ id: j.id, name: j.name.trim().slice(0, 80),
          target: isNum(j.target) ? Math.min(1e9, Math.max(0, j.target)) : 0,
          saved: isNum(j.saved) ? Math.min(1e9, Math.max(0, j.saved)) : 0,
          icon: isStr(j.icon) && j.icon ? j.icon.slice(0, 8) : "🫙" });
    }
    if (Array.isArray(b.medications)) for (const m of b.medications) {
      if (isObj(m) && isStr(m.id) && isStr(m.name) && m.name.trim())
        bloom.medications.push({ id: m.id, name: m.name.trim().slice(0,80),
          time: isStr(m.time) && /^\d{2}:\d{2}$/.test(m.time) ? m.time : "08:00",
          tabletsLeft: isNum(m.tabletsLeft) ? Math.min(100000, Math.max(0, Math.round(m.tabletsLeft))) : 0,
          perDose: isNum(m.perDose) ? Math.min(100, Math.max(1, Math.round(m.perDose))) : 1 });
    }
    if (Array.isArray(b.medLog)) for (const l of b.medLog) {
      if (isObj(l) && isStr(l.id) && isStr(l.medId) && dateOk(l.date))
        bloom.medLog.push({ id: l.id, medId: l.medId, date: l.date });
    }
    if (Array.isArray(b.trips)) for (const t of b.trips) {
      if (isObj(t) && isStr(t.id) && isStr(t.destination) && t.destination.trim() && dateOk(t.startDate))
        bloom.trips.push({ id: t.id, destination: t.destination.trim().slice(0,100), startDate: t.startDate,
          endDate: dateOk(t.endDate) ? t.endDate : t.startDate,
          packing: Array.isArray(t.packing) ? t.packing.filter((x): x is Record<string,unknown> => isObj(x) && isStr(x.id) && isStr(x.label))
            .map((x) => ({ id: x.id as string, label: (x.label as string).slice(0,100), done: x.done === true })) : [] });
    }
    if (Array.isArray(b.chores)) for (const c of b.chores) {
      if (isObj(c) && isStr(c.id) && isStr(c.name) && c.name.trim())
        bloom.chores.push({ id: c.id, name: c.name.trim().slice(0,100),
          recurrence: c.recurrence === "weekly" ? "weekly" : "daily",
          weekday: isNum(c.weekday) ? Math.min(6, Math.max(0, Math.round(c.weekday))) : 0,
          ...(dateOk(c.lastDone) ? { lastDone: c.lastDone } : {}) });
    }
    if (Array.isArray(b.stickers)) for (const st of b.stickers) {
      if (isObj(st) && isStr(st.id) && dateOk(st.date))
        bloom.stickers.push({ id: st.id, date: st.date, emoji: isStr(st.emoji) ? st.emoji.slice(0,8) : "⭐",
          text: isStr(st.text) ? st.text.slice(0,80) : "" });
    }
    if (Array.isArray(b.vision)) for (const v of b.vision) {
      if (isObj(v) && isStr(v.id) && isStr(v.title) && v.title.trim())
        bloom.vision.push({ id: v.id, title: v.title.trim().slice(0,100),
          emoji: isStr(v.emoji) ? v.emoji.slice(0,8) : "✨", text: isStr(v.text) ? v.text.slice(0,300) : "",
          color: isStr(v.color) ? v.color.slice(0,30) : "#b388eb",
          ...(isStr(v.imageUrl) && v.imageUrl.length < 2000000 ? { imageUrl: v.imageUrl } : {}) });
    }
    if (isStr(b.palette)) bloom.palette = b.palette.slice(0,40);
    if (isStr(b.landscape)) bloom.landscape = b.landscape.slice(0,40);
    bloom.lampOn = b.lampOn !== false;
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true, migratedFrom: version,
    state: { version: 2, settings, habits, days, goals, books, money, skills, plans, quickTasks, events, notes, gym, bloom },
  };
}

// ── load / save ──────────────────────────────────────────────────────────────
export type LoadResult =
  | { status: "fresh"; state: PlannerState }
  | { status: "loaded"; state: PlannerState }
  | { status: "migrated"; state: PlannerState; from: 1 }
  | { status: "corrupt"; state: PlannerState; raw: string; errors: string[] };

export function load(): LoadResult {
  let raw: string | null = null;
  try { raw = localStorage.getItem(STORAGE_KEY); }
  catch { return { status: "fresh", state: defaultState() }; }
  if (!raw) return { status: "fresh", state: defaultState() };

  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch {
    return { status: "corrupt", state: defaultState(), raw, errors: ["Saved data is not valid JSON."] };
  }
  const result = validateAndMigrate(parsed);
  if (!result.ok)
    return { status: "corrupt", state: defaultState(), raw, errors: result.errors };
  if (result.migratedFrom === 1) {
    try {
      if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, raw);
    } catch { /* best-effort; migration is additive */ }
    return { status: "migrated", state: result.state, from: 1 };
  }
  return { status: "loaded", state: result.state };
}

export function save(state: PlannerState): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

export function clearAllData() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch { /* ignore */ }
}

// ── dates (midnight rollover) ─────────────────────────────────────────────────────
export function plannerDate(now = new Date()): string {
  // Midnight rollover: Sugeesh sleeps by 11pm and does no late-night
  // entries, so the planner day is simply the calendar day.
  return toKey(now);
}
export function toKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key: string, n: number): string {
  const d = fromKey(key); d.setDate(d.getDate() + n); return toKey(d);
}

// ── XP & levels ──────────────────────────────────────────────────────────────
export const LEVELS: { name: string; xp: number }[] = [
  { name: "Seedling", xp: 0 }, { name: "Sprout", xp: 100 },
  { name: "Meadow", xp: 300 }, { name: "Grove", xp: 700 },
  { name: "Wildwood", xp: 1500 }, { name: "Elderwood", xp: 3000 },
];

export function totalXp(state: PlannerState): number {
  const xpById = new Map(state.habits.map((h) => [h.id, h.xp]));
  let total = 0;
  for (const day of Object.values(state.days))
    for (const id of day.doneHabits)
      total += day.habitXp?.[id] ?? xpById.get(id) ?? 10;
  return total;
}

export function levelFor(xp: number) {
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = null;
  for (let i = 0; i < LEVELS.length; i++)
    if (xp >= LEVELS[i].xp) { current = LEVELS[i]; next = LEVELS[i + 1] ?? null; }
  return { current, next, progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1 };
}

export function doneCount(state: PlannerState, day: DayEntry): number {
  const ids = new Set(state.habits.map((h) => h.id));
  return day.doneHabits.filter((id) => ids.has(id)).length;
}

/** Plans & important dates to surface on the dashboard: only on their day. */
export function plansForDay(state: PlannerState, dayKey: string): Plan[] {
  return state.plans.filter((p) => {
    if (p.done || !p.date) return false;
    if (p.date === dayKey) return true;
    // Yearly repeats (birthdays) land on the same month-day every year.
    return p.repeatYearly === true && p.date.slice(5) === dayKey.slice(5);
  });
}

/** Next occurrence of a plan on/after todayKey, or null. Yearly plans roll
 *  forward to next year once this year's date has passed. */
export function nextPlanDate(plan: Plan, todayKey: string): string | null {
  if (plan.done || !plan.date) return null;
  if (!plan.repeatYearly) return plan.date >= todayKey ? plan.date : null;
  const thisYear = `${todayKey.slice(0, 4)}-${plan.date.slice(5)}`;
  if (thisYear >= todayKey) return thisYear;
  return `${Number(todayKey.slice(0, 4)) + 1}-${plan.date.slice(5)}`;
}

export function streakFor(state: PlannerState, todayKey: string): number {
  let streak = 0;
  let cursor = (state.days[todayKey]?.doneHabits.length ?? 0) > 0 ? todayKey : addDays(todayKey, -1);
  while ((state.days[cursor]?.doneHabits.length ?? 0) > 0) {
    streak++; cursor = addDays(cursor, -1);
  }
  return streak;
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

/** Phase C: how many of the last `days` days included this habit. */
export function habitConsistency(
  state: PlannerState, habitId: string, todayKey: string, days = 7
): number {
  let count = 0;
  for (let i = 0; i < days; i++) {
    if (state.days[addDays(todayKey, -i)]?.doneHabits.includes(habitId)) count++;
  }
  return count;
}

/** Phase D: heatmap intensity 0–4 for a day's habit completion. */
export function heatLevel(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  const ratio = done / total;
  if (ratio >= 1) return 4;
  if (ratio >= 0.66) return 3;
  if (ratio >= 0.33) return 2;
  return 1;
}

export interface LifeArea { label: string; icon: string; value: number; hint: string; }

/** Phase D: life-balance areas from the last 30 days of existing data.
 *  Values are 0–1; no new tracking burden, everything is derived. */
export function lifeBalance(state: PlannerState, todayKey: string): LifeArea[] {
  const keys = Array.from({ length: 30 }, (_, i) => addDays(todayKey, i - 29));
  const days = keys.map((k) => state.days[k]).filter(Boolean);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

  const habitDone = days.reduce((s, d) => s + doneCount(state, d), 0);
  const habitPossible = state.habits.length * 30;
  const waterAvg = avg(days.map((d) => d.water));
  const sleepAvg = avg(days.map((d) => d.sleepMinutes).filter((v): v is number => v != null));
  const moodAvg = avg(days.map((d) => d.mood).filter((v): v is number => v != null));
  const learnMins = state.skills.reduce(
    (s, sk) => s + sk.sessions
      .filter((x) => keys.includes(x.date))
      .reduce((a, x) => a + x.minutes, 0), 0);
  const journalDays = days.filter((d) => d.journal.trim()).length;
  const monthPrefix = todayKey.slice(0, 7);
  const monthIn = state.money.filter((m) => m.type === "in" && m.date.startsWith(monthPrefix))
    .reduce((s, m) => s + m.amount, 0);
  const monthSave = state.money.filter((m) => m.type === "save" && m.date.startsWith(monthPrefix))
    .reduce((s, m) => s + m.amount, 0);

  return [
    { label: "Habits", icon: "🌿", value: clamp01(habitPossible ? habitDone / habitPossible : 0),
      hint: `${habitDone}/${habitPossible} tended` },
    { label: "Water", icon: "💧", value: clamp01(state.settings.waterGoal ? waterAvg / state.settings.waterGoal : 0),
      hint: `${waterAvg.toFixed(1)} glasses/day` },
    { label: "Sleep", icon: "🌙", value: clamp01(sleepAvg / 480),
      hint: sleepAvg ? `${Math.floor(sleepAvg / 60)}h ${Math.round(sleepAvg % 60)}m avg` : "not tracked yet" },
    { label: "Mood", icon: "🙂", value: clamp01(moodAvg / 5),
      hint: moodAvg ? `${moodAvg.toFixed(1)}/5 avg` : "no check-ins yet" },
    { label: "Learning", icon: "📚", value: clamp01(learnMins / 600),
      hint: `${learnMins} min this month` },
    { label: "Journal", icon: "🪶", value: clamp01(journalDays / 30),
      hint: `${journalDays}/30 days` },
    { label: "Saving", icon: "🌱", value: clamp01(monthIn > 0 ? monthSave / monthIn : monthSave > 0 ? 1 : 0),
      hint: monthIn > 0 ? `${Math.round((monthSave / monthIn) * 100)}% of income` : "this month" },
  ];
}
