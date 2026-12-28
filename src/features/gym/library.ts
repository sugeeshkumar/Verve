// library.ts — seeded exercise catalogue + Sugeesh's 6-day plan (G2).
// Pure data/helpers, no React. Catalogue is derived from his plan
// (~/workspace/goals/verve-personal-planner/files/sugeesh-gym-plan.md):
// alternatives like "DB/Cable" stay one entry with a note; supersets
// ("Adductor + Seated Calf Raise") split into two routine entries.
// A modest set of common extras is marked source:"extra".

import type { GymCustomExercise, GymRoutine, GymState } from "@/lib/store";
import type { MuscleGroup } from "./muscles";

export interface LibraryExercise {
  id: string;
  name: string;
  primary: MuscleGroup;
  secondary: MuscleGroup[];
  equipment: string;
  aliases: string[];
  note?: string;
  source: "plan" | "extra" | "custom";
}

type Seed = [string, string, MuscleGroup, MuscleGroup[], string, string[], (string | undefined)?];
const ex = (s: Seed): LibraryExercise => ({
  id: s[0], name: s[1], primary: s[2], secondary: s[3],
  equipment: s[4], aliases: s[5], note: s[6], source: "plan",
});

export const EXERCISE_LIBRARY: LibraryExercise[] = [
  // Day 1 — Push 1 (pecs + tri)
  ex(["skullcrushers", "Skullcrushers", "arms", [], "Barbell / EZ bar", ["skull crusher", "lying triceps extension"]]),
  ex(["overhead-tri-extension", "DB/Cable Overhead Tri Extn", "arms", [], "Dumbbell / cable", ["overhead triceps extension", "overhead extension"]]),
  ex(["bb-bench-press", "BB Bench Press", "chest", ["shoulders", "arms"], "Barbell", ["bench press", "bench", "barbell bench"]]),
  ex(["inc-db-press", "Inc DB Press", "chest", ["shoulders", "arms"], "Dumbbells", ["incline dumbbell press", "incline db press"]]),
  ex(["inc-db-flies", "Inc DB Flies", "chest", ["shoulders"], "Dumbbells", ["incline fly", "incline flies"]]),
  ex(["high-pulley-flies", "High Pulley Cable/ Machine Flies", "chest", ["shoulders"], "Cable / machine", ["cable fly", "machine fly", "pec deck"]]),
  ex(["kickback", "Kickback", "arms", [], "Cable / dumbbell", ["triceps kickback", "cable kickback"]]),
  ex(["cable-push-down", "Cable Push Down", "arms", [], "Cable", ["pushdown", "triceps pushdown", "push down"]]),
  ex(["reverse-push-down", "Reverse Push Down", "arms", [], "Cable", ["reverse grip pushdown"]]),
  // Day 2 — Pull 1 (lat + bi)
  ex(["lat-pull-down", "Lat Pull Down", "back", ["arms"], "Cable", ["lat pulldown", "pulldown"]]),
  ex(["chest-supported-smith-row", "Chest Supported Smith Rowing", "back", ["arms"], "Smith machine", ["chest supported row", "smith row"], "Normal / reverse grip"]),
  ex(["cable-reverse-flies", "Cable Reverse Flies", "shoulders", ["back"], "Cable", ["reverse fly", "rear delt fly"]]),
  ex(["t-bar-rowing", "T Bar Rowing", "back", ["arms"], "T-bar / machine", ["t-bar row", "t bar row"]]),
  ex(["shrugs", "Shrugs", "shoulders", ["back"], "Barbell / dumbbells", ["shrug"]]),
  ex(["barbell-curl", "Barbell Curl", "arms", [], "Barbell", ["bb curl"]]),
  ex(["db-alternate-curl", "DB Alternate Curl/ Hammer", "arms", [], "Dumbbells", ["alternate curl", "alternating curl", "hammer curl"]]),
  ex(["preacher-db-curl", "Preacher DB Hammer/ Curl", "arms", [], "Dumbbell + preacher bench", ["preacher hammer"]]),
  ex(["ez-spider-curl", "EZ Spider Curl", "arms", [], "EZ bar", ["spider curl"]]),
  // Day 3 — Leg
  ex(["squats", "Barbell/ Smith Squats", "legs", ["glutes", "core"], "Barbell / Smith machine", ["squat", "barbell squat", "smith squat"]]),
  ex(["leg-extension", "Leg Extension", "legs", [], "Machine", []]),
  ex(["lunges", "Lunges/ Split Squats", "legs", ["glutes"], "Dumbbells / bodyweight", ["lunge", "split squat", "bulgarian"]]),
  ex(["leg-curl", "Leg Curl", "legs", [], "Machine", ["hamstring curl"]]),
  ex(["leg-press", "Leg Press", "legs", ["glutes"], "Machine", []]),
  ex(["adductor", "Adductor", "legs", ["glutes"], "Machine", ["adductor machine"]]),
  ex(["seated-calf-raise", "Seated Calf Raise", "legs", [], "Machine", ["calf raise"]]),
  ex(["abductor", "Abductor", "glutes", ["legs"], "Machine", ["abductor machine"]]),
  ex(["machine-calf-raise", "Machine Calf Raise", "legs", [], "Machine", ["standing calf raise"]]),
  // Day 4 — Push 2 (delts + tri)
  ex(["single-arm-lateral-raise", "Single Arm Lateral Raise", "shoulders", [], "Dumbbell / cable", ["lateral raise"]]),
  ex(["front-raise", "DB/ Rod/ Cable Front Raise", "shoulders", [], "Dumbbell / rod / cable", ["front raise"]]),
  ex(["single-arm-db-extension", "Single Arm DB Extn", "arms", [], "Dumbbell", ["single arm extension"]]),
  ex(["rope-push-down", "Rope Push Down", "arms", [], "Cable + rope", ["rope pushdown"]]),
  ex(["dips", "Dips/ Reverse Push Ups", "chest", ["arms", "shoulders"], "Parallel bars / bench", ["dip", "reverse push up"]]),
  ex(["rear-bb-press", "Rear BB Press", "shoulders", ["arms"], "Barbell", ["behind neck press", "rear press"]]),
  ex(["close-grip-bench-press", "Close Grip Bench Press", "arms", ["chest", "shoulders"], "Barbell", ["close grip bench", "cgbp"]]),
  ex(["db-shoulder-press", "DB Shoulder Press", "shoulders", ["arms"], "Dumbbells", ["shoulder press", "dumbbell shoulder press"]]),
  // Day 5 — Pull 2 (lat + bi)
  ex(["deadlift", "Deadlift", "back", ["glutes", "legs"], "Barbell", ["conventional deadlift"]]),
  ex(["lat-pull-close-grip", "Lat Pull Reverse/ Close Grip", "back", ["arms"], "Cable", ["close grip lat pull", "reverse grip lat pull"]]),
  ex(["straight-arm-push-down", "Straight Arm Push Down", "back", ["arms"], "Cable", ["straight arm pulldown"]]),
  ex(["face-pull", "Face Pull", "shoulders", ["back"], "Cable + rope", []]),
  ex(["single-arm-rowing", "Single Arm Cable/ Seated/ DB Rowing", "back", ["arms"], "Cable / dumbbell", ["single arm row", "seated row", "db row"]]),
  ex(["inc-db-hammer", "Inc DB Hammer", "arms", [], "Dumbbells + incline bench", ["incline hammer curl"]]),
  ex(["cable-concentration-curl", "Cable Concentration Curl", "arms", [], "Cable", ["concentration curl"]]),
  ex(["preacher-curl", "Preacher Curl", "arms", [], "Preacher bench", ["preacher"]]),
  ex(["reverse-curl", "Reverse Curl", "arms", [], "Barbell / EZ bar", []]),
  // Day 6 — Push 3 (chest + shoulder)
  ex(["decline-press", "Declined Press (Smith/Machine)", "chest", ["shoulders", "arms"], "Smith machine / machine", ["decline press", "decline bench"]]),
  ex(["inc-bb-press", "Inc BB Press/ Seated Machine Press", "chest", ["shoulders", "arms"], "Barbell / machine", ["incline bench press", "incline bb press", "seated machine press"]]),
  ex(["low-pulley-crossover", "Low Pulley Cable Crossover", "chest", ["shoulders"], "Cable", ["cable crossover", "low pulley fly"]]),
  ex(["bent-arm-pullover", "Bent-Arm Pullover", "chest", ["back", "arms"], "Dumbbell / barbell", ["pullover"]]),
  ex(["arnold-press", "Arnold Press", "shoulders", ["arms"], "Dumbbells", []]),
  ex(["military-press", "Military Press", "shoulders", ["arms"], "Barbell", ["overhead press", "ohp"]]),
  ex(["upright-rowing", "Upright Rowing", "shoulders", ["arms", "back"], "Barbell / cable", ["upright row"]]),
  ex(["seated-db-lateral-raise", "Double Arm Seated DB Lateral Raise", "shoulders", [], "Dumbbells", ["seated lateral raise"]]),
  // Common extras (not in his plan, clearly useful)
  { id: "push-up", name: "Push-Up", primary: "chest", secondary: ["shoulders", "arms", "core"], equipment: "Bodyweight", aliases: ["pushup", "push up"], source: "extra" },
  { id: "pull-up", name: "Pull-Up", primary: "back", secondary: ["arms"], equipment: "Bar", aliases: ["pullup", "pull up", "chin up"], source: "extra" },
  { id: "barbell-row", name: "Barbell Row", primary: "back", secondary: ["arms"], equipment: "Barbell", aliases: ["bent over row", "bb row"], source: "extra" },
  { id: "romanian-deadlift", name: "Romanian Deadlift", primary: "glutes", secondary: ["legs", "back"], equipment: "Barbell / dumbbells", aliases: ["rdl"], source: "extra" },
  { id: "hip-thrust", name: "Hip Thrust", primary: "glutes", secondary: ["legs"], equipment: "Barbell + bench", aliases: [], source: "extra" },
  { id: "plank", name: "Plank", primary: "core", secondary: ["shoulders"], equipment: "Bodyweight", aliases: [], source: "extra" },
  { id: "crunch", name: "Crunch", primary: "core", secondary: [], equipment: "Bodyweight / cable", aliases: ["cable crunch", "sit up"], source: "extra" },
  { id: "goblet-squat", name: "Goblet Squat", primary: "legs", secondary: ["glutes", "core"], equipment: "Dumbbell / kettlebell", aliases: [], source: "extra" },
];

export const libraryById = (id: string) => EXERCISE_LIBRARY.find((e) => e.id === id);

const allExercises = (customs: GymCustomExercise[]): LibraryExercise[] => [
  ...EXERCISE_LIBRARY,
  ...customs.map((c) => ({
    ...c,
    primary: c.primary as MuscleGroup,
    secondary: c.secondary as MuscleGroup[],
    aliases: [], source: "custom" as const,
  })),
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Exact/alias match of a free-typed exercise name to the catalogue. */
export function matchLibraryExercise(
  name: string, customs: GymCustomExercise[] = []
): LibraryExercise | null {
  const n = norm(name);
  if (!n) return null;
  const all = allExercises(customs);
  for (const e of all) if (norm(e.name) === n) return e;
  for (const e of all) if (e.aliases.some((a) => norm(a) === n)) return e;
  // Longest alias contained in the typed name ("bench" inside "bench press")
  let best: LibraryExercise | null = null;
  let bestLen = 0;
  for (const e of all)
    for (const a of [e.name, ...e.aliases]) {
      const na = norm(a);
      if (na.length > bestLen && n.includes(na)) { best = e; bestLen = na.length; }
    }
  return best;
}

export function searchLibrary(
  query: string, group: MuscleGroup | "all",
  customs: GymCustomExercise[] = []
): LibraryExercise[] {
  const q = norm(query);
  const all = allExercises(customs);
  return all.filter((e) => {
    if (group !== "all" && e.primary !== group && !e.secondary.includes(group))
      return false;
    if (!q) return true;
    return norm(e.name).includes(q) || e.aliases.some((a) => norm(a).includes(q))
      || norm(e.equipment).includes(q);
  });
}

// ── Sugeesh's 6-day plan as seed routines ────────────────────────────
export interface PlanDay {
  seedKey: string; name: string; focus: string;
  exercises: { exerciseId: string; sets: number; note?: string }[];
}
const day = (seedKey: string, name: string, focus: string,
  ids: (string | [string, number, string])[]): PlanDay => ({
  seedKey, name, focus,
  exercises: ids.map((x) => Array.isArray(x)
    ? { exerciseId: x[0], sets: x[1], note: x[2] }
    : { exerciseId: x, sets: 3 }),
});

export const SUGEESH_PLAN: PlanDay[] = [
  day("sugeesh-day1", "Day 1 · Push 1", "Pecs + Tri", [
    "skullcrushers", "overhead-tri-extension", "bb-bench-press", "inc-db-press",
    "inc-db-flies", "high-pulley-flies", "kickback",
    ["cable-push-down", 3, "Superset with Reverse Push Down"],
    ["reverse-push-down", 3, "Superset with Cable Push Down"],
  ]),
  day("sugeesh-day2", "Day 2 · Pull 1", "Lat + Bi", [
    "lat-pull-down", "chest-supported-smith-row", "cable-reverse-flies",
    "t-bar-rowing", "shrugs", "barbell-curl", "db-alternate-curl",
    "preacher-db-curl", "ez-spider-curl",
  ]),
  day("sugeesh-day3", "Day 3 · Leg", "Legs", [
    "squats", "leg-extension", "lunges", "leg-curl", "leg-press",
    ["adductor", 2, "Superset with Seated Calf Raise"],
    ["seated-calf-raise", 2, "Superset with Adductor"],
    ["abductor", 2, "Superset with Machine Calf Raise"],
    ["machine-calf-raise", 2, "Superset with Abductor"],
  ]),
  day("sugeesh-day4", "Day 4 · Push 2", "Delts + Tri", [
    "single-arm-lateral-raise", "front-raise", "single-arm-db-extension",
    "rope-push-down", "dips", "rear-bb-press", "close-grip-bench-press",
    "db-shoulder-press",
  ]),
  day("sugeesh-day5", "Day 5 · Pull 2", "Lat + Bi", [
    "deadlift", "lat-pull-close-grip", "straight-arm-push-down", "face-pull",
    "single-arm-rowing", "inc-db-hammer", "cable-concentration-curl",
    "preacher-curl", "reverse-curl",
  ]),
  day("sugeesh-day6", "Day 6 · Push 3", "Chest + Shoulder", [
    "decline-press", "inc-bb-press", "low-pulley-crossover", "bent-arm-pullover",
    "arnold-press", "military-press", "upright-rowing", "seated-db-lateral-raise",
  ]),
];

/** Seed his plan into gym state. Idempotent: days already present
 *  (by seedKey or name) are skipped, never duplicated. Week plan is
 *  filled Mon–Sat = Day 1–6, Sun rest, only if currently all empty.
 *  Returns how many routines were added. Mutates the passed gym
 *  (call inside patch()). */
export function seedSugeeshPlan(gym: GymState, makeId: () => string): number {
  let added = 0;
  const seededIds: string[] = [];
  for (const d of SUGEESH_PLAN) {
    const existing = gym.routines.find(
      (r) => r.seedKey === d.seedKey || r.name === d.name);
    if (existing) { seededIds.push(existing.id); continue; }
    const routine: GymRoutine = {
      id: makeId(), name: d.name, focus: d.focus, seedKey: d.seedKey,
      exercises: d.exercises.map((e) => ({
        id: makeId(),
        exerciseId: e.exerciseId,
        name: libraryById(e.exerciseId)?.name ?? e.exerciseId,
        sets: e.sets, reps: 0, // blank = fill in as you train
        ...(e.note ? { note: e.note } : {}),
      })),
    };
    gym.routines.push(routine);
    seededIds.push(routine.id);
    added++;
  }
  if (gym.weekPlan.every((x) => !x))
    gym.weekPlan = [...seededIds, null].slice(0, 7);
  if (!gym.rotationNextId && seededIds.length)
    gym.rotationNextId = seededIds[0];
  return added;
}

/** Routine assigned to a weekday (0=Mon..6=Sun), or null for rest. */
export function routineForWeekday(gym: GymState, weekday: number): GymRoutine | null {
  const id = gym.weekPlan[weekday];
  return gym.routines.find((r) => r.id === id) ?? null;
}

/** Next routine in rotation. The stored pointer wins when set and
 *  valid — "Set as next in rotation" is an explicit choice, and
 *  finishing a session advances the pointer past the routine trained
 *  (session.ts), so rotation still moves on its own. Only with no
 *  valid pointer do we derive from the last completed routine
 *  session, then fall back to the first routine. */
export function nextInRotation(gym: GymState): GymRoutine | null {
  if (!gym.routines.length) return null;
  const pointed = gym.routines.find((r) => r.id === gym.rotationNextId);
  if (pointed) return pointed;
  const last = [...gym.sessions]
    .filter((s) => s.routineId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (last?.routineId) {
    const i = gym.routines.findIndex((r) => r.id === last.routineId);
    if (i >= 0) return gym.routines[(i + 1) % gym.routines.length];
  }
  return gym.routines[0];
}

// ── first-time setup: Push/Pull/Legs starters ────────────────────────
export const STARTER_PLAN: PlanDay[] = [
  day("starter-push", "Push", "Chest · shoulders · triceps", [
    "bb-bench-press", "inc-db-press", "db-shoulder-press", "cable-push-down",
  ]),
  day("starter-pull", "Pull", "Back · biceps", [
    "lat-pull-down", "barbell-row", "face-pull", "barbell-curl",
  ]),
  day("starter-legs", "Legs", "Quads · hamstrings · calves", [
    "squats", "leg-press", "leg-curl", "seated-calf-raise",
  ]),
];

/** Seed Push/Pull/Legs starters. Idempotent by seedKey/name; assigns
 *  Mon/Wed/Fri only when the week is empty. Mutates gym (patch()). */
export function seedStarterPlan(gym: GymState, makeId: () => string): number {
  let added = 0;
  const ids: string[] = [];
  for (const d of STARTER_PLAN) {
    const existing = gym.routines.find(
      (r) => r.seedKey === d.seedKey || r.name === d.name);
    if (existing) { ids.push(existing.id); continue; }
    const routine: GymRoutine = {
      id: makeId(), name: d.name, focus: d.focus, seedKey: d.seedKey,
      exercises: d.exercises.map((e) => ({
        id: makeId(), exerciseId: e.exerciseId,
        name: libraryById(e.exerciseId)?.name ?? e.exerciseId,
        sets: e.sets, reps: 0,
      })),
    };
    gym.routines.push(routine);
    ids.push(routine.id);
    added++;
  }
  if (gym.weekPlan.every((x) => !x))
    gym.weekPlan = [ids[0] ?? null, null, ids[1] ?? null, null, ids[2] ?? null, null, null];
  if (!gym.rotationNextId && ids.length) gym.rotationNextId = ids[0];
  return added;
}

const STARTER_NAMES = new Set(["push", "pull", "legs"]);
export const isStarterRoutine = (r: GymRoutine) =>
  r.seedKey?.startsWith("starter-") || STARTER_NAMES.has(r.name.trim().toLowerCase());
export const hasSeededPlan = (gym: GymState) =>
  gym.routines.some((r) => r.seedKey?.startsWith("sugeesh-")
    || /^Day [1-6] ·/.test(r.name));
/** Sugeesh's duplicate case: generic starters beside his Day 1–6 plan. */
export function duplicateStarters(gym: GymState): GymRoutine[] {
  if (!hasSeededPlan(gym)) return [];
  return gym.routines.filter(isStarterRoutine);
}
/** Remove starter routines only; logged sessions/history untouched.
 *  Week assignments to them become Rest; rotation moves to Day 1
 *  (or the first remaining routine). Mutates gym (patch()). */
export function removeStarterRoutines(gym: GymState): number {
  const starters = duplicateStarters(gym);
  if (!starters.length) return 0;
  const ids = new Set(starters.map((r) => r.id));
  gym.routines = gym.routines.filter((r) => !ids.has(r.id));
  gym.weekPlan = gym.weekPlan.map((x) => (x && ids.has(x) ? null : x));
  if (gym.rotationNextId && ids.has(gym.rotationNextId)) {
    const day1 = gym.routines.find((r) => r.seedKey === "sugeesh-day1")
      ?? gym.routines[0];
    if (day1) gym.rotationNextId = day1.id;
    else delete gym.rotationNextId;
  }
  return starters.length;
}

/** Duplicate a routine (new ids, no seedKey so seeding stays honest). */
export function copyRoutine(
  gym: GymState, routineId: string, makeId: () => string
): GymRoutine | null {
  const source = gym.routines.find((r) => r.id === routineId);
  if (!source) return null;
  const copy: GymRoutine = {
    id: makeId(),
    name: `${source.name} copy`.slice(0, 80),
    ...(source.focus ? { focus: source.focus } : {}),
    exercises: source.exercises.map((e) => ({ ...e, id: makeId() })),
  };
  const at = gym.routines.findIndex((r) => r.id === routineId);
  gym.routines.splice(at + 1, 0, copy);
  return copy;
}

// ── per-exercise user notes ──────────────────────────────────────────
export const exerciseNoteKey = (name: string, exerciseId?: string) =>
  exerciseId ?? `name:${norm(name)}`;
export function getExerciseNote(
  gym: Pick<GymState, "exerciseNotes">, name: string, exerciseId?: string
): string {
  return gym.exerciseNotes?.[exerciseNoteKey(name, exerciseId)] ?? "";
}
export function setExerciseNote(
  gym: GymState, name: string, exerciseId: string | undefined, note: string
) {
  if (!gym.exerciseNotes) gym.exerciseNotes = {};
  const key = exerciseNoteKey(name, exerciseId);
  const clean = note.trim().slice(0, 240);
  if (clean) gym.exerciseNotes[key] = clean;
  else delete gym.exerciseNotes[key];
}
