// G2: exercise library, Sugeesh's seeded 6-day plan, week assignment,
// rotation, custom exercises, validation of the new gym fields.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";
import {
  EXERCISE_LIBRARY, SUGEESH_PLAN, matchLibraryExercise, nextInRotation,
  routineForWeekday, searchLibrary, seedSugeeshPlan,
} from "../src/features/gym/library.ts";
import { groupsForExercise } from "../src/features/gym/muscles.ts";

let n = 0;
const makeId = () => `id-${++n}`;

test("library covers his plan exercises with groups and equipment", () => {
  const plan = EXERCISE_LIBRARY.filter((e) => e.source === "plan");
  assert.ok(plan.length >= 49, `plan exercises: ${plan.length}`);
  for (const e of EXERCISE_LIBRARY) {
    assert.ok(e.name && e.primary && e.equipment, e.id);
  }
  assert.equal(new Set(EXERCISE_LIBRARY.map((e) => e.id)).size, EXERCISE_LIBRARY.length);
  for (const d of SUGEESH_PLAN)
    for (const e of d.exercises)
      assert.ok(EXERCISE_LIBRARY.some((x) => x.id === e.exerciseId), e.exerciseId);
});

test("seeding his plan is explicit, ordered and idempotent", () => {
  const gym = emptyGym();
  assert.equal(seedSugeeshPlan(gym, makeId), 6);
  assert.equal(gym.routines.length, 6);
  assert.deepEqual(gym.routines.map((r) => r.name), [
    "Day 1 · Push 1", "Day 2 · Pull 1", "Day 3 · Leg",
    "Day 4 · Push 2", "Day 5 · Pull 2", "Day 6 · Push 3",
  ]);
  assert.equal(gym.routines[0].exercises[0].name, "Skullcrushers");
  assert.equal(gym.routines[2].exercises.find((e) => e.name === "Adductor").sets, 2);
  assert.equal(gym.weekPlan[6], null); // Sunday rest
  assert.equal(routineForWeekday(gym, 0).name, "Day 1 · Push 1");
  assert.equal(routineForWeekday(gym, 6), null);
  // second seed: no duplicates
  assert.equal(seedSugeeshPlan(gym, makeId), 0);
  assert.equal(gym.routines.length, 6);
});

test("seeding does not clobber an existing week plan", () => {
  const gym = emptyGym();
  gym.routines.push({ id: "mine", name: "Mine", exercises: [] });
  gym.weekPlan[0] = "mine";
  seedSugeeshPlan(gym, makeId);
  assert.equal(gym.weekPlan[0], "mine");
  assert.equal(gym.routines.length, 7);
});

test("rotation: no pointer derives from last completed session", () => {
  const gym = emptyGym();
  seedSugeeshPlan(gym, makeId);
  assert.equal(nextInRotation(gym).name, "Day 1 · Push 1"); // seed pointer
  delete gym.rotationNextId;
  assert.equal(nextInRotation(gym).name, "Day 1 · Push 1"); // first routine
  gym.sessions.push({
    id: "s1", date: "2026-12-28", title: "Day 1 · Push 1",
    routineId: gym.routines[0].id, entries: [],
  });
  assert.equal(nextInRotation(gym).name, "Day 2 · Pull 1");
});

test("rotation: manual pointer beats last-session derivation", () => {
  // Sugeesh's case: Circuit done Sunday, starter Push sits after it,
  // but he tapped "Set as next" on Pull — Pull must win.
  const gym = emptyGym();
  gym.routines.push(
    { id: "circuit", name: "Circuit", exercises: [] },
    { id: "push", name: "Push", exercises: [] },
    { id: "pull", name: "Pull", exercises: [] },
  );
  gym.sessions.push({
    id: "s1", date: "2026-12-27", title: "Circuit",
    routineId: "circuit", entries: [],
  });
  assert.equal(nextInRotation(gym).name, "Push"); // derived, no pointer
  gym.rotationNextId = "pull";
  assert.equal(nextInRotation(gym).name, "Pull"); // manual choice wins
});

test("rotation: invalid pointer falls back to derivation", () => {
  const gym = emptyGym();
  gym.routines.push(
    { id: "circuit", name: "Circuit", exercises: [] },
    { id: "push", name: "Push", exercises: [] },
  );
  gym.sessions.push({
    id: "s1", date: "2026-12-27", title: "Circuit",
    routineId: "circuit", entries: [],
  });
  gym.rotationNextId = "ghost";
  assert.equal(nextInRotation(gym).name, "Push");
  gym.sessions = [];
  assert.equal(nextInRotation(gym).name, "Circuit"); // first routine
});

test("library search and muscle filter", () => {
  assert.ok(searchLibrary("bench", "all").some((e) => e.id === "bb-bench-press"));
  assert.ok(searchLibrary("", "legs").every(
    (e) => e.primary === "legs" || e.secondary.includes("legs")));
  assert.ok(searchLibrary("cable", "arms").length > 0);
  assert.equal(searchLibrary("zzzz", "all").length, 0);
});

test("quick-log inference uses library names, aliases and customs", () => {
  assert.deepEqual(groupsForExercise("BB Bench Press"), ["chest", "shoulders", "arms"]);
  assert.deepEqual(groupsForExercise("skullcrushers"), ["arms"]);
  assert.deepEqual(groupsForExercise("kickback"), ["arms"]); // triceps, not glutes
  assert.deepEqual(groupsForExercise("leg press"), ["legs", "glutes"]);
  assert.equal(matchLibraryExercise("bench").id, "bb-bench-press");
  const customs = [{ id: "c1", name: "Cable Y Raise", primary: "shoulders", secondary: [], equipment: "Cable" }];
  assert.deepEqual(groupsForExercise("cable y raise", customs), ["shoulders"]);
  assert.ok(searchLibrary("y raise", "all", customs).some((e) => e.source === "custom"));
});

test("new gym fields round-trip; junk is sanitised", () => {
  const s = defaultState();
  seedSugeeshPlan(s.gym, makeId);
  s.gym.customExercises.push({
    id: "c1", name: "Cable Y Raise", primary: "shoulders",
    secondary: ["arms"], equipment: "Cable",
  });
  const r = validateAndMigrate(structuredClone(s));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.gym, s.gym);

  const junk = defaultState();
  junk.gym.weekPlan = ["nope", 42, null];
  junk.gym.rotationNextId = "ghost";
  junk.gym.customExercises = [{ id: "x" }, null, { id: "y", name: "Ok", primary: "core", secondary: [1, "arms"], equipment: 5 }];
  const r2 = validateAndMigrate(structuredClone(junk));
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.state.gym.weekPlan, [null, null, null, null, null, null, null]);
  assert.equal(r2.state.gym.rotationNextId, undefined);
  assert.deepEqual(r2.state.gym.customExercises, [
    { id: "y", name: "Ok", primary: "core", secondary: ["arms"], equipment: "" },
  ]);
});
