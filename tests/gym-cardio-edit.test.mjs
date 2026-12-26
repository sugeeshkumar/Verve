import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCardioQuick, weeklyCardio, cardioLegGlowSets, removeCardio, restoreCardio,
} from "../src/features/gym/cardio.ts";
import { dayScore, editEntrySets, validateEditedSets } from "../src/features/gym/muscles.ts";
import { streaks, heatmap } from "../src/features/gym/progress.ts";
import { validateAndMigrate } from "../src/lib/store.ts";

const cardio = [
  { id: "c1", date: "2026-12-21", kind: "treadmill", label: "Treadmill walk/run", minutes: 20, distanceKm: 2 },
  { id: "c2", date: "2026-12-23", kind: "cycle", label: "Cycle", minutes: 30, distanceKm: 8 },
  { id: "c3", date: "2026-12-24", kind: "swimming", label: "Swimming", minutes: 45 },
];

test("cardio quick-type parsing", () => {
  assert.deepEqual(parseCardioQuick("treadmill 20 min"),
    { kind: "treadmill", label: "Treadmill walk/run", minutes: 20 });
  const c = parseCardioQuick("cycle 30 min 8 km");
  assert.equal(c.kind, "cycle"); assert.equal(c.minutes, 30); assert.equal(c.distanceKm, 8);
  assert.equal(parseCardioQuick("swim 45m 300 kcal").calories, 300);
  assert.equal(parseCardioQuick("bench 60 x 8 x 3"), null);
  assert.equal(parseCardioQuick("treadmill"), null);
  assert.equal(parseCardioQuick("banana 20 min"), null);
});

test("weekly cardio + leg glow cap", () => {
  const w = weeklyCardio(cardio, "2026-12-26"); // Sat, week Mon 21st
  assert.equal(w.minutes, 95);
  assert.equal(w.distanceKm, 10);
  assert.equal(w.legMinutes, 50);
  assert.equal(cardioLegGlowSets(cardio, "2026-12-26"), 3); // 50/10 capped
  assert.equal(cardioLegGlowSets([cardio[0]], "2026-12-26"), 2);
});

test("day score counts cardio sensibly", () => {
  const base = { setsToday: 0, water: 0, waterGoal: 8, sleepMinutes: null, habitsDone: 0, habitsTotal: 0 };
  assert.equal(dayScore({ ...base, cardioMinutes: 30 }), 20); // half training
  assert.equal(dayScore({ ...base, cardioMinutes: 60 }), 40);
  assert.equal(dayScore({ ...base, setsToday: 6, cardioMinutes: 30 }), 40);
  assert.equal(dayScore(base), 0);
});

test("cardio days count for streaks + heatmap", () => {
  const s = streaks([], "2026-12-24", cardio);
  assert.equal(s.trainingDays, 3);
  const heat = heatmap([], "2026-12-26", 1, cardio).flat();
  assert.ok(heat.find((h) => h.date === "2026-12-23").sets >= 1);
});

test("cardio remove/restore undo", () => {
  const { cardio: next, removed } = removeCardio(cardio, "c2");
  assert.equal(next.length, 2);
  assert.deepEqual(restoreCardio(next, removed).map((c) => c.id), ["c1", "c2", "c3"]);
});

test("cardio sanitising + old backup import", () => {
  const old = validateAndMigrate({ version: 2, settings: {}, habits: [], days: {} });
  assert.equal(old.ok, true);
  assert.deepEqual(old.state.gym.cardio, []);
  const junk = validateAndMigrate({
    version: 2, settings: {}, habits: [], days: {},
    gym: { cardio: [
      { id: "a", date: "2026-12-26", kind: "cycle", label: "Cycle", minutes: 30, distanceKm: 8 },
      { id: "b", date: "nope", minutes: 20 },
      { id: "c", date: "2026-12-26", minutes: -5 },
      { id: "d", date: "2026-12-25", kind: "x", label: "", minutes: 99999, calories: 250 },
    ] },
  });
  assert.equal(junk.ok, true);
  assert.equal(junk.state.gym.cardio.length, 2);
  assert.equal(junk.state.gym.cardio[0].minutes, 1440); // clamped, sorted first
});

const sessions = [{
  id: "s1", date: "2026-12-21", title: "Day 1 · Push 1",
  entries: [{ exercise: "BB Bench Press", sets: [
    { reps: 8, weightKg: 60, done: true },
    { reps: 6, weightKg: 65, done: true },
  ] }],
}];

test("edit past set numbers + undo via previous", () => {
  const { sessions: next, previous } = editEntrySets(sessions, "s1", 0, [
    { reps: 8, weightKg: 62.5, done: true },
    { reps: 6, weightKg: 67.5, done: true },
    { reps: 4, weightKg: 70, done: true },
  ]);
  assert.equal(next[0].entries[0].sets.length, 3);
  assert.equal(next[0].entries[0].sets[2].weightKg, 70);
  assert.equal(previous.sets.length, 2);
  const back = editEntrySets(next, "s1", 0, previous.sets).sessions;
  assert.deepEqual(back[0].entries[0].sets, sessions[0].entries[0].sets);
});

test("edit validation rejects junk", () => {
  assert.equal(validateEditedSets([]).ok, false);
  assert.equal(validateEditedSets([{ reps: 0, weightKg: 60, done: true }]).ok, false);
  assert.equal(validateEditedSets([{ reps: 8, weightKg: -1, done: true }]).ok, false);
  assert.equal(validateEditedSets([{ reps: 8, weightKg: 0, done: true }]).ok, true); // bodyweight
  const bad = editEntrySets(sessions, "s1", 0, [{ reps: 0, weightKg: 60, done: true }]);
  assert.equal(bad.previous, null);
  assert.equal(bad.sessions, sessions);
});

import { goalProgress } from "../src/features/gym/progress.ts";
test("goal matches quick-log name Bench to BB Bench Press goal", () => {
  const goal = { id: "g1", title: "BB Bench Press 100 kg", target: 100, current: 0,
    unit: "kg", kind: "exercise", exerciseName: "BB Bench Press" };
  const sess = [{ id: "s", date: "2026-12-26", title: "Quick log",
    entries: [{ exercise: "Bench", sets: [{ reps: 8, weightKg: 62.5, done: true }] }] }];
  const p = goalProgress(goal, sess, [], "2026-12-26");
  assert.equal(p.current, 62.5);
  assert.equal(p.label, "62.5 / 100 kg");
});
