// Phase C — garden tree, water glass, habit tiles, mood widget.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultState, emptyDay, habitConsistency } from "../src/lib/store.ts";

test("habit consistency counts the last 7 days", () => {
  const state = defaultState();
  const id = state.habits[0].id;
  for (const key of ["2026-12-25", "2026-12-24", "2026-12-20", "2026-12-01"]) {
    state.days[key] = { ...emptyDay(), doneHabits: [id] };
  }
  assert.equal(habitConsistency(state, id, "2026-12-25"), 3);
  assert.equal(habitConsistency(state, "nope", "2026-12-25"), 0);
});

test("shared widgets are used on Home and Today; water can exceed goal", () => {
  const home = readFileSync(new URL("../src/features/home/HomeView.tsx", import.meta.url), "utf8");
  const today = readFileSync(new URL("../src/features/today/TodayView.tsx", import.meta.url), "utf8");
  const widgets = readFileSync(
    new URL("../src/components/planner/widgets.tsx", import.meta.url), "utf8");
  for (const src of [home, today]) {
    assert.match(src, /<GardenTree/);
    assert.match(src, /<HabitTiles/);
    assert.match(src, /<WaterGlass/);
    assert.match(src, /<MoodCheckin/);
    assert.doesNotMatch(src, /Math\.min\(state\.settings\.waterGoal, d\.water \+ 1\)/);
  }
  assert.match(widgets, /MOOD_LABELS = \["Rough", "Low", "Okay", "Good", "Great"\]/);
  assert.match(widgets, /in bloom/);
});
