// Phase E — yearly plan repeats, additive goal/plan fields.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultState, nextPlanDate, plansForDay, validateAndMigrate,
} from "../src/lib/store.ts";

const birthday = {
  id: "p1", title: "Amma's birthday", date: "2025-06-14",
  note: "", done: false, repeatYearly: true,
};

test("yearly plans land on the same month-day every year", () => {
  const state = defaultState();
  state.plans = [birthday];
  assert.equal(plansForDay(state, "2026-06-14").length, 1);
  assert.equal(plansForDay(state, "2027-06-14").length, 1);
  assert.equal(plansForDay(state, "2026-06-15").length, 0);
});

test("nextPlanDate rolls yearly plans forward", () => {
  assert.equal(nextPlanDate(birthday, "2026-06-01"), "2026-06-14");
  assert.equal(nextPlanDate(birthday, "2026-06-14"), "2026-06-14");
  assert.equal(nextPlanDate(birthday, "2026-06-15"), "2027-06-14");
  assert.equal(nextPlanDate({ ...birthday, repeatYearly: false }, "2026-01-01"), null);
  assert.equal(nextPlanDate({ ...birthday, done: true }, "2026-01-01"), null);
});

test("goal targetDate and plan repeatYearly round-trip; old data loads", () => {
  const state = defaultState();
  state.goals = [{
    id: "g1", title: "Dads phn", target: "", milestones: [],
    targetDate: "2027-01-31",
  }];
  state.plans = [birthday, { id: "p2", title: "Trip", date: "", note: "", done: false }];
  const r = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.goals, state.goals);
  assert.deepEqual(r.state.plans, state.plans);
});
