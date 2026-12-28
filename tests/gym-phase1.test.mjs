// Phase 1 easy/premium: setup splits, duplicate-starter cleanup,
// progression hint, repeat last, copy routine, exercise notes,
// earned rest-day streaks. Numbers hand-checked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";
import {
  copyRoutine, duplicateStarters, getExerciseNote, removeStarterRoutines,
  seedStarterPlan, seedSugeeshPlan, setExerciseNote,
} from "../src/features/gym/library.ts";
import {
  lastCompletedSession, lastPerformance, progressionHint,
  startRepeatLastSession,
} from "../src/features/gym/session.ts";
import { streaks } from "../src/features/gym/progress.ts";

let n = 0;
const makeId = () => `p1-${++n}`;
const T0 = Date.parse("2026-12-28T10:00:00");
const sess = (id, date, entries = [{ exercise: "Bench", sets: [{ reps: 8, weightKg: 60, done: true }] }], extra = {}) =>
  ({ id, date, title: "Workout", entries, ...extra });

test("setup: Push/Pull/Legs starters seed Mon/Wed/Fri, idempotent", () => {
  const gym = emptyGym();
  assert.equal(seedStarterPlan(gym, makeId), 3);
  assert.deepEqual(gym.routines.map((r) => r.name), ["Push", "Pull", "Legs"]);
  assert.deepEqual(gym.weekPlan.map((id) =>
    gym.routines.find((r) => r.id === id)?.name ?? "Rest"),
    ["Push", "Rest", "Pull", "Rest", "Legs", "Rest", "Rest"]);
  assert.equal(gym.rotationNextId, gym.routines[0].id);
  assert.equal(seedStarterPlan(gym, makeId), 0); // never duplicates
  assert.equal(gym.routines.length, 3);
});

test("duplicate starters beside Day 1-6: detected, cleanup keeps history", () => {
  const gym = emptyGym();
  seedStarterPlan(gym, makeId); // Push/Pull/Legs, Mon/Wed/Fri, rotation Push
  seedSugeeshPlan(gym, makeId); // Day 1-6 added beside them
  gym.sessions.push(sess("circuit", "2026-12-27"));
  assert.deepEqual(duplicateStarters(gym).map((r) => r.name),
    ["Push", "Pull", "Legs"]);
  assert.equal(removeStarterRoutines(gym), 3);
  assert.equal(gym.routines.length, 6);
  assert.ok(gym.routines.every((r) => /^Day [1-6]/.test(r.name)));
  assert.equal(gym.sessions.length, 1); // history preserved
  assert.equal(gym.routines.find((r) => r.id === gym.rotationNextId).name,
    "Day 1 · Push 1"); // rotation repaired off deleted starter
  assert.deepEqual(duplicateStarters(gym), []);
  // Starters alone (no Day plan) are NOT duplicates.
  const only = emptyGym(); seedStarterPlan(only, makeId);
  assert.deepEqual(duplicateStarters(only), []);
  assert.equal(removeStarterRoutines(only), 0);
});

test("progression hint: hit all -> +2.5kg / +5lb, missed -> match, honest nulls", () => {
  const hit = lastPerformance([sess("a", "2026-12-21", [
    { exercise: "BB Bench Press", exerciseId: "bb-bench-press", sets: [
      { reps: 8, weightKg: 60, done: true },
      { reps: 8, weightKg: 60, done: true },
      { reps: 9, weightKg: 60, done: true },
    ] },
  ])], "BB Bench Press", "bb-bench-press");
  const up = progressionHint(hit, 8, "kg");
  assert.equal(up.kind, "up");
  assert.equal(up.suggestedKg, 62.5); // 60 + 2.5 hand-checked
  assert.match(up.message, /62\.5 kg/);
  const upLb = progressionHint(hit, 8, "lb");
  assert.ok(Math.abs(upLb.suggestedKg - (60 + 5 * 0.45359237)) < 0.01);
  assert.match(upLb.message, /\+5 lb/);

  const missed = lastPerformance([sess("b", "2026-12-21", [
    { exercise: "BB Bench Press", exerciseId: "bb-bench-press", sets: [
      { reps: 8, weightKg: 60, done: true },
      { reps: 6, weightKg: 60, done: true },
    ] },
  ])], "BB Bench Press", "bb-bench-press");
  const match = progressionHint(missed, 8, "kg");
  assert.equal(match.kind, "match");
  assert.match(match.message, /Match last time/);

  assert.equal(progressionHint(null, 8), null); // no history
  assert.equal(progressionHint(hit, 0), null); // no rep target
  const bodyweight = lastPerformance([sess("c", "2026-12-21", [
    { exercise: "Push-Up", sets: [{ reps: 20, weightKg: 0, done: true }] },
  ])], "Push-Up");
  assert.equal(progressionHint(bodyweight, 15), null); // no weight to add
});

test("repeat last workout prefills exact sets; copy routine duplicates cleanly", () => {
  const gym = emptyGym();
  seedSugeeshPlan(gym, makeId);
  gym.sessions.push(
    sess("old", "2026-12-26"),
    { id: "circuit", date: "2026-12-27", title: "Circuit", entries: [
      { exercise: "Cable Push Down", exerciseId: "cable-push-down", sets: [
        { reps: 12, weightKg: 10, done: true, warmup: true },
        { reps: 12, weightKg: 25, done: true },
        { reps: 10, weightKg: 25, done: true },
      ] },
      { exercise: "Skipped Thing", sets: [{ reps: 5, weightKg: 5, done: false }] },
    ] },
  );
  assert.equal(lastCompletedSession(gym.sessions).id, "circuit");
  const active = startRepeatLastSession(gym, "2026-12-28", T0, makeId);
  assert.equal(active.title, "Circuit");
  assert.equal(active.entries.length, 1); // undone exercise dropped
  assert.deepEqual(active.entries[0].sets.map((s) => [s.weightKg, s.reps, s.done, Boolean(s.warmup)]),
    [[10, 12, false, true], [25, 12, false, false], [25, 10, false, false]]);
  assert.equal(active.entries[0].targetSets, 2);

  const copy = copyRoutine(gym, gym.routines[0].id, makeId);
  assert.equal(copy.name, "Day 1 · Push 1 copy");
  assert.equal(copy.seedKey, undefined);
  assert.equal(copy.exercises.length, gym.routines[0].exercises.length);
  assert.notEqual(copy.exercises[0].id, gym.routines[0].exercises[0].id);
  assert.equal(gym.routines[1].id, copy.id); // inserted after source
  assert.equal(copyRoutine(gym, "nope", makeId), null);
});

test("exercise notes: set/get/clear, sanitised import, old backups load", () => {
  const gym = emptyGym();
  setExerciseNote(gym, "Lat Pull Down", "lat-pull-down", "  seat height 4, grip wide  ");
  assert.equal(getExerciseNote(gym, "Lat Pull Down", "lat-pull-down"),
    "seat height 4, grip wide");
  setExerciseNote(gym, "My Custom Move", undefined, "slow negatives");
  assert.equal(getExerciseNote(gym, "my custom move"), "slow negatives");
  setExerciseNote(gym, "Lat Pull Down", "lat-pull-down", "   ");
  assert.equal(getExerciseNote(gym, "Lat Pull Down", "lat-pull-down"), "");

  const state = defaultState();
  state.gym.exerciseNotes = {
    "lat-pull-down": " seat 4 ", "": "junk", "x": 42, "y": "  ",
    long: "z".repeat(400),
  };
  const round = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(round.ok, true);
  assert.equal(round.state.gym.exerciseNotes["lat-pull-down"], "seat 4");
  assert.equal(round.state.gym.exerciseNotes.long.length, 240);
  assert.deepEqual(Object.keys(round.state.gym.exerciseNotes).sort(),
    ["lat-pull-down", "long"]);

  const old = defaultState();
  delete old.gym.exerciseNotes; // pre-Phase-1 backup
  const loaded = validateAndMigrate(JSON.parse(JSON.stringify(old)));
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.state.gym.exerciseNotes, {});
});

test("earned rest days: 7-day run banks 1, missed scheduled day absorbed", () => {
  // Mon-Sat train, Sun planned rest, Mon train = 7 training days in
  // run -> bank 1. Tue missed (scheduled) -> absorbed, run survives.
  // Wed train -> run 8. Today Thu not trained yet (grace).
  const plan = ["d1", "d2", "d3", "d4", "d5", "d6", null]; // Sun rest
  const dates = [
    "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24",
    "2026-12-25", "2026-12-26", // Mon-Sat
    // Sun 27 planned rest
    "2026-12-28", // Mon: 7th training day -> earn 1
    // Tue 29 missed scheduled -> absorbed (bank 1 -> 0)
    "2026-12-30", // Wed train
  ];
  const sessions = dates.map((d, i) => sess(`s${i}`, d));
  const st = streaks(sessions, "2026-12-31", [], plan); // Thu today
  assert.equal(st.currentDayStreak, 8);
  assert.equal(st.longestDayStreak, 8);
  assert.equal(st.bankedRestDays, 0);
  assert.equal(st.absorbedRestDays, 1);

  // Before the miss: bank shows 1.
  const before = streaks(sessions.slice(0, 7), "2026-12-29", [], plan);
  assert.equal(before.currentDayStreak, 7);
  assert.equal(before.bankedRestDays, 1);
  assert.equal(before.absorbedRestDays, 0);

  // No bank -> missed scheduled day breaks the run (old semantics).
  const broke = streaks(
    [sess("a", "2026-12-28"), sess("c", "2026-12-30")],
    "2026-12-31", [], plan);
  assert.equal(broke.currentDayStreak, 1);
  assert.equal(broke.bankedRestDays, 0);

  // Bank caps at 2: 21 straight training days earn at 7/14/21 -> 2.
  const straight = Array.from({ length: 21 }, (_, i) =>
    sess(`d${i}`, `2026-12-${String(i + 1).padStart(2, "0")}`));
  const capped = streaks(straight, "2026-12-21");
  assert.equal(capped.currentDayStreak, 21);
  assert.equal(capped.bankedRestDays, 2);
});
