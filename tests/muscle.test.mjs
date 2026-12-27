// Muscle-map logic: quick-type parser, exercise→group inference,
// weekly volume/glow/next, day score, and the model cell map.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dayScore, entrySummary, glowFor, groupsForExercise, nextMuscle,
  parseQuickLog, removeEntryAt, removeMatchingEntry, restoreEntry,
  weekByBody, weekDayLabels, weeklySets,
} from "../src/features/gym/muscles.ts";

test("parseQuickLog parses reel-style entries", () => {
  assert.deepEqual(parseQuickLog("leg press 150 x 12 x 3"), {
    exercise: "Leg press", weightKg: 150, reps: 12, sets: 3,
    groups: ["legs", "glutes"],
  });
  assert.deepEqual(parseQuickLog("bench 60x8x4"), {
    exercise: "Bench", weightKg: 60, reps: 8, sets: 4,
    groups: ["chest", "shoulders", "arms"],
  });
  assert.equal(parseQuickLog("squat 100kg x 5 x 5").weightKg, 100);
  // G5: lb→kg at 2-decimal precision (was 99.8 at 1-decimal).
  assert.equal(parseQuickLog("deadlift 220 lb x 3 x 2").weightKg, 99.79);
  assert.equal(parseQuickLog("row 50 x 10").sets, 1);
});

test("parseQuickLog rejects junk", () => {
  for (const bad of ["", "leg press", "150 x 12", "bench 0 x 8 x 4",
    "bench 60 x 0 x 4", "bench 60 x 8 x 99", "bench sixty x 8"])
    assert.equal(parseQuickLog(bad), null, bad);
});

test("exercise inference covers the split", () => {
  assert.equal(groupsForExercise("Lat pulldown")[0], "back");
  assert.equal(groupsForExercise("Shoulder press")[0], "shoulders");
  assert.equal(groupsForExercise("Biceps curl")[0], "arms");
  assert.equal(groupsForExercise("Romanian deadlift")[0], "glutes");
  assert.equal(groupsForExercise("Calf raise")[0], "legs");
  assert.equal(groupsForExercise("Plank")[0], "core");
  assert.deepEqual(groupsForExercise("Underwater basket weaving"), []);
});

const session = (date, exercise, n) => ({
  id: date + exercise, date, title: "Quick log",
  entries: [{ exercise, sets: Array.from({ length: n }, () => ({ reps: 10, weightKg: 50, done: true })) }],
});

test("weekly sets: primary full, secondary half, other weeks excluded", () => {
  // 2026-12-26 is a Saturday; week starts Mon 2026-12-21.
  const sets = weeklySets([
    session("2026-12-21", "Bench press", 4),
    session("2026-12-26", "Leg press", 3),
    session("2026-12-14", "Squat", 10), // previous week
  ], "2026-12-26");
  assert.equal(sets.chest, 4);
  assert.equal(sets.shoulders, 2);
  assert.equal(sets.legs, 3);
  assert.equal(sets.glutes, 1.5);
  assert.equal(sets.back, 0);
});

test("next muscle is the least trained; legs win ties (skip-legs guard)", () => {
  const empty = weeklySets([], "2026-12-26");
  assert.equal(nextMuscle(empty), "legs");
  const sets = weeklySets([session("2026-12-26", "Squat", 6)], "2026-12-26");
  assert.equal(nextMuscle(sets), "back");
});

test("glow saturates at 12 sets, dark at zero", () => {
  const glow = glowFor({ chest: 12, back: 6, shoulders: 0, arms: 24, core: 3, glutes: 0, legs: 9 });
  assert.equal(glow.chest, 1);
  assert.equal(glow.back, 0.5);
  assert.equal(glow.shoulders, 0);
  assert.equal(glow.arms, 1);
});

test("week body-by-body labels trained days", () => {
  const week = weekByBody([
    session("2026-12-21", "Bench press", 4),
    session("2026-12-24", "Leg press", 3),
  ], "2026-12-26");
  assert.deepEqual(week, ["chest", null, null, "legs", null, null, null]);
});

test("week strip labels a trained day with its routine name, not dominant muscle", () => {
  // Sugeesh 2026-12-27 (Sun): "Circuit" full-body session read SHOULDERS.
  const routines = [
    { id: "circuit", name: "Circuit", exercises: [] },
    { id: "push1", name: "Day 1 · Push 1", exercises: [] },
  ];
  const done = (exercise, n) => ({
    exercise,
    sets: Array.from({ length: n }, () => ({ reps: 10, weightKg: 20, done: true })),
  });
  const labels = weekDayLabels([
    { id: "a", date: "2026-12-21", title: "Day 1 · Push 1", routineId: "push1",
      entries: [done("Bench press", 3)] },
    { id: "b", date: "2026-12-27", title: "Circuit", routineId: "circuit",
      entries: [done("Shoulder press", 4), done("Bench press", 2),
        done("Lat pulldown", 2), done("Squat", 2), done("Biceps curl", 2)] },
  ], routines, "2026-12-27");
  assert.deepEqual(labels, ["Push 1", null, null, null, null, null, "Circuit"]);
});

test("week strip falls back to Full body / dominant group without one routine", () => {
  const done = (exercise, n) => ({
    exercise,
    sets: Array.from({ length: n }, () => ({ reps: 10, weightKg: 20, done: true })),
  });
  const routines = [
    { id: "r1", name: "Alpha", exercises: [] },
    { id: "r2", name: "Beta", exercises: [] },
  ];
  const labels = weekDayLabels([
    // No routine, 4 primary groups -> Full body (Mon)
    { id: "a", date: "2026-12-21", title: "Freestyle",
      entries: [done("Bench press", 2), done("Lat pulldown", 2),
        done("Squat", 2), done("Shoulder press", 2)] },
    // No routine, one group -> dominant label (Tue)
    { id: "b", date: "2026-12-22", title: "Quick log",
      entries: [done("Shoulder press", 3), done("Bench press", 1)] },
    // Two routines same day, <4 groups -> dominant, not a routine name (Wed)
    { id: "c", date: "2026-12-23", title: "Alpha", routineId: "r1",
      entries: [done("Bench press", 3)] },
    { id: "d", date: "2026-12-23", title: "Beta", routineId: "r2",
      entries: [done("Bench press", 1), done("Squat", 1)] },
    // Deleted routine id -> treated as no routine (Thu)
    { id: "e", date: "2026-12-24", title: "Gone", routineId: "missing",
      entries: [done("Leg press", 3)] },
    // Warm-up sets only -> not trained (Fri)
    { id: "f", date: "2026-12-25", title: "Alpha", routineId: "r1",
      entries: [{ exercise: "Bench press",
        sets: [{ reps: 10, weightKg: 20, done: true, warmup: true }] }] },
  ], routines, "2026-12-27");
  assert.deepEqual(labels,
    ["Full body", "Shoulders", "Chest", "Legs", null, null, null]);
});

test("day score blends training, water, sleep, habits", () => {
  assert.equal(dayScore({ setsToday: 12, water: 8, waterGoal: 8, sleepMinutes: 480, habitsDone: 6, habitsTotal: 6 }), 100);
  assert.equal(dayScore({ setsToday: 0, water: 0, waterGoal: 8, sleepMinutes: null, habitsDone: 0, habitsTotal: 6 }), 0);
  assert.equal(dayScore({ setsToday: 6, water: 4, waterGoal: 8, sleepMinutes: 240, habitsDone: 3, habitsTotal: 6 }), 50);
});


const entry = (exercise, weightKg, reps, n) => ({
  exercise,
  sets: Array.from({ length: n }, () => ({ reps, weightKg, done: true })),
});
const logSession = (id, entries) => ({ id, date: "2026-12-26", title: "Quick log", entries });

test("removeEntryAt deletes one entry and drops empty sessions", () => {
  const sessions = [
    logSession("a", [entry("Bench", 60, 8, 4), entry("Leg press", 150, 12, 3)]),
    logSession("b", [entry("Lat pulldown", 50, 10, 3)]),
  ];
  const one = removeEntryAt(sessions, "a", 0);
  assert.equal(one.removed.entry.exercise, "Bench");
  assert.deepEqual(one.sessions.map((s) => s.entries.map((e) => e.exercise)),
    [["Leg press"], ["Lat pulldown"]]);
  const emptied = removeEntryAt(one.sessions, "b", 0);
  assert.deepEqual(emptied.sessions.map((s) => s.id), ["a"]);
  // original untouched, bad targets are no-ops
  assert.equal(sessions[0].entries.length, 2);
  assert.equal(removeEntryAt(sessions, "nope", 0).removed, null);
  assert.equal(removeEntryAt(sessions, "a", 9).removed, null);
});

test("removeMatchingEntry undoes exactly the logged entry", () => {
  const bench = entry("Bench", 60, 8, 4);
  const sessions = [logSession("a", [bench, entry("Bench", 60, 8, 4), entry("Squat", 80, 5, 5)])];
  const { sessions: next, removed } = removeMatchingEntry(sessions, "a", bench);
  assert.equal(removed.entryIndex, 1); // most recent match
  assert.equal(next[0].entries.length, 2);
  assert.equal(weeklySets(next, "2026-12-26").chest, 4);
});

test("restoreEntry puts a deleted entry back, recreating its session", () => {
  const sessions = [logSession("a", [entry("Bench", 60, 8, 4), entry("Squat", 80, 5, 5)])];
  const { sessions: afterDelete, removed } = removeEntryAt(sessions, "a", 0);
  assert.deepEqual(restoreEntry(afterDelete, removed), sessions);
  const only = [logSession("a", [entry("Bench", 60, 8, 4)])];
  const gone = removeEntryAt(only, "a", 0);
  assert.deepEqual(gone.sessions, []);
  assert.deepEqual(restoreEntry(gone.sessions, gone.removed), only);
});

test("entrySummary formats uniform and mixed entries", () => {
  assert.equal(entrySummary(entry("Bench", 60, 8, 4)), "60 kg × 8 × 4");
  assert.equal(entrySummary(entry("Push-up", 0, 15, 3)), "15 × 3");
  assert.equal(entrySummary({ exercise: "Bench", sets: [
    { reps: 8, weightKg: 60, done: true }, { reps: 6, weightKg: 70, done: true },
  ] }), "2 sets · top 70 kg");
});
