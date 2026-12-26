// G5 forge hero stats: whole-body-lit %, lit groups, sets-left countdown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyLitPercent, litGroupCount, setsLeftToday } from "../src/features/gym/muscles.ts";

const zero = { chest: 0, back: 0, shoulders: 0, arms: 0, core: 0, glutes: 0, legs: 0 };
const set = (done = true) => ({ weightKg: 60, reps: 8, done });

test("bodyLitPercent: dark week 0, fully lit 100, partial scales", () => {
  assert.equal(bodyLitPercent(zero), 0);
  const full = Object.fromEntries(Object.keys(zero).map((g) => [g, 12]));
  assert.equal(bodyLitPercent(full), 100);
  assert.equal(bodyLitPercent({ ...zero, chest: 12 }), 14); // 1/7 groups
  assert.equal(bodyLitPercent({ ...zero, chest: 6, legs: 6 }), 14);
});

test("litGroupCount counts groups with any sets", () => {
  assert.equal(litGroupCount(zero), 0);
  assert.equal(litGroupCount({ ...zero, chest: 3, arms: 0.5 }), 2);
});

test("setsLeftToday counts down per exercise, extras don't over-credit", () => {
  const routine = [{ name: "BB Bench Press", sets: 3 }, { name: "Kickback", sets: 2 }];
  assert.deepEqual(setsLeftToday(routine, []), { planned: 5, done: 0, left: 5 });
  const entries = [
    { exercise: "bb bench press", sets: [set(), set(), set(), set()] },
    { exercise: "Kickback", sets: [set(), set(false)] },
    { exercise: "Squat", sets: [set(), set(), set()] },
  ];
  assert.deepEqual(setsLeftToday(routine, entries), { planned: 5, done: 4, left: 1 });
});
