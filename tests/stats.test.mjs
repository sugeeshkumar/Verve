// Phase D — heatmap levels and life balance from existing data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultState, emptyDay, heatLevel, lifeBalance } from "../src/lib/store.ts";

test("heat levels scale with completion", () => {
  assert.equal(heatLevel(0, 6), 0);
  assert.equal(heatLevel(1, 6), 1);
  assert.equal(heatLevel(3, 6), 2);
  assert.equal(heatLevel(4, 6), 3);
  assert.equal(heatLevel(6, 6), 4);
  assert.equal(heatLevel(0, 0), 0);
});

test("life balance derives areas from the last 30 days", () => {
  const state = defaultState();
  const id = state.habits[0].id;
  state.days["2026-12-25"] = {
    ...emptyDay(), doneHabits: [id], water: 8, mood: 4, sleepMinutes: 480,
    journal: "a good day",
  };
  state.money.push(
    { id: "m1", date: "2026-12-01", label: "Salary", amount: 1000, type: "in" },
    { id: "m2", date: "2026-12-02", label: "Save", amount: 250, type: "save" },
  );
  const areas = lifeBalance(state, "2026-12-25");
  assert.equal(areas.length, 7);
  for (const a of areas) assert.ok(a.value >= 0 && a.value <= 1, a.label);
  const saving = areas.find((a) => a.label === "Saving");
  assert.equal(Math.round(saving.value * 100), 25);
  const water = areas.find((a) => a.label === "Water");
  assert.ok(water.value > 0);
});

test("life balance is safe with no data at all", () => {
  const areas = lifeBalance(defaultState(), "2026-12-25");
  assert.ok(areas.every((a) => a.value === 0));
});
