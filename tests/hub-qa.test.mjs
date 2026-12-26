import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { streakFor, habitConsistency, totalXp, plannerDate } from "../src/lib/store.ts";

// Hub QA regressions (2026-12-26): Library book tap appeared dead because
// the detail panel opens below all shelves, off-screen, with no scroll.
test("bookshelf scrolls detail panel into view on open", () => {
  const src = readFileSync("src/features/growth/Bookshelf.tsx", "utf8");
  assert.match(src, /detailRef/);
  assert.match(src, /scrollIntoView/);
  assert.match(src, /prefers-reduced-motion/);
});

// Midnight rollover: selectedDate must follow today forward when the
// app stays open past midnight (ticks must not land on yesterday).
test("planner follows selectedDate across midnight", () => {
  const src = readFileSync("src/components/planner/PlannerProvider.tsx", "utf8");
  assert.match(src, /prevTodayRef/);
  assert.equal(plannerDate(new Date(2026, 11, 26, 23, 59)), "2026-12-26");
  assert.equal(plannerDate(new Date(2026, 11, 27, 0, 1)), "2026-12-27");
});

// Habit numbers hand-checked in browser QA with seeded data.
test("habit streak/consistency/XP maths", () => {
  const habits = [
    { id: "h1", name: "A", icon: "🌱", xp: 10 },
    { id: "h2", name: "B", icon: "🌱", xp: 15 },
  ];
  const day = (done) => ({
    mood: null, energy: null, water: 0, sleepMinutes: null,
    goodThings: ["", "", ""], journal: "", doneHabits: done,
    habitXp: Object.fromEntries(done.map((id) => [id, id === "h1" ? 10 : 15])),
  });
  const state = {
    habits,
    days: {
      "2026-12-26": day(["h1", "h2"]),
      "2026-12-25": day(["h1"]),
      "2026-12-24": day(["h1", "h2"]),
      "2026-12-23": day([]),
    },
  };
  assert.equal(streakFor(state, "2026-12-26"), 3);
  assert.equal(habitConsistency(state, "h1", "2026-12-26", 7), 3);
  assert.equal(habitConsistency(state, "h2", "2026-12-26", 7), 2);
  assert.equal(totalXp(state), 25 + 10 + 25);
  // streak survives a not-yet-done today
  assert.equal(streakFor(state, "2026-12-27"), 3);
});

// Gym wave backdrop: user-provided image, optimised, reduced-motion safe.
test("gym wave backdrop asset + CSS guards", () => {
  assert.ok(existsSync("public/gym-forge-wave.jpg"));
  assert.ok(statSync("public/gym-forge-wave.jpg").size < 80_000, "wave image stays light");
  const css = readFileSync("src/features/gym/gym.css", "utf8");
  assert.match(css, /\.gym-wave/);
  assert.match(css, /gym-forge-wave\.jpg/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.gym-wave \{ animation: none/);
  const shell = readFileSync("src/features/gym/GymShell.tsx", "utf8");
  assert.match(shell, /gym-wave/);
});
