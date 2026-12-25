// Regression checks for the iPhone layout errors reported 2026-12-25:
// Mood calendar Sunday column overflowing its card, and Growth goal
// rows/forms squeezing off-screen with real (sample) content.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/features/home/HomeView.tsx", import.meta.url), "utf8");

test("seven-column grids can shrink to the phone width", () => {
  assert.match(css, /\.moodcal \{[^}]*repeat\(7, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.moodcal \.mc \{[^}]*min-width: 0; width: 100%; padding: 0;/);
  assert.match(css, /\.week \{[^}]*repeat\(7, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.trend \{[^}]*repeat\(7, minmax\(0, 1fr\)\)/);
});

test("goal rows and add-forms wrap instead of overflowing on mobile", () => {
  assert.match(css, /\.milestone \{[^}]*flex: 1; min-width: 0;[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.addrow input \{ flex: 1 1 140px; min-width: 0; \}/);
  assert.match(css, /@media \(max-width: 560px\) \{[\s\S]*?\.addrow \{ flex-direction: column;/);
  assert.match(css, /input\[type="date"\]/);
});

test("a goal with no milestones never renders 0/0 on Home", () => {
  assert.match(home, /No milestones yet — tap to add the first step/);
  assert.doesNotMatch(home, /\{goalDone\}\/\{activeGoal\.milestones\.length\} milestones/);
});
