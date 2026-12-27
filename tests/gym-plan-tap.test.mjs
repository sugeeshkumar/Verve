// Phone bug 2026-12-27: "Set as next in rotation" appeared dead on iPhone.
// Guards: visible done state at the tap spot + action row clear of bottom nav.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const plan = fs.readFileSync(new URL("../src/features/gym/GymPlan.tsx", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../src/features/gym/gym.css", import.meta.url), "utf8");

test("rotation button shows ✓ Next in rotation and disables when active", () => {
  assert.match(plan, /✓ Next in rotation/);
  assert.match(plan, /disabled=\{next\?\.id === r\.id\}/);
  assert.match(plan, /gym-rotation-confirm/);
});

test("routine actions stay clear of fixed bottom nav on phone", () => {
  assert.match(css, /\.gym-routine-actions-row \{ scroll-margin-bottom: 132px; \}/);
  assert.match(css, /\.gym-routine-actions-row \.gym-btn \{\s*flex: 1 1 160px; min-height: 52px;/);
  assert.match(css, /touch-action: manipulation;/);
});
