// G5 hub signals + settings: Home card selector, calendar workout
// chips, kg/lb conversion (storage stays kg), settings validation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gymHubSummary, workoutsOnDay } from "../src/features/gym/hub.ts";
import {
  displayToKg, fmtVolume, fmtWeight, fmtWeightDelta, kgToDisplay,
} from "../src/features/gym/units.ts";
import { entrySummary, parseQuickLog } from "../src/features/gym/muscles.ts";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";

const TODAY = "2026-12-28"; // Monday
const set = (done = true) => ({ weightKg: 60, reps: 8, done });

function gymWithPlan() {
  const gym = emptyGym();
  gym.routines = [
    { id: "r1", name: "Day 1 · Push 1", focus: "Pecs + Tri", exercises: [
      { id: "e1", name: "BB Bench Press", sets: 3, reps: 0 },
      { id: "e2", name: "Kickback", sets: 2, reps: 0 },
    ] },
    { id: "r2", name: "Day 2 · Pull 1", focus: "Lat + Bi", exercises: [
      { id: "e3", name: "Lat Pull Down", sets: 3, reps: 0 },
    ] },
  ];
  gym.weekPlan = ["r1", "r2", null, null, null, null, null];
  gym.rotationNextId = "r1";
  return gym;
}

test("hub summary: empty state invites adding the plan", () => {
  const g = gymHubSummary(emptyGym(), TODAY);
  assert.equal(g.state, "empty");
  assert.equal(g.nextRoutine, null);
  assert.equal(g.ctaHref, "/gym/plan");
  assert.match(g.line, /6-day plan/);
});

test("hub summary: assigned today, sets left, body-lit, last workout", () => {
  const gym = gymWithPlan();
  gym.sessions = [
    { id: "s0", date: "2026-12-26", title: "Day 6 · Push 3", entries: [
      { exercise: "Arnold Press", sets: [set(), set(), set()] },
    ] },
    { id: "s1", date: TODAY, title: "Quick log", entries: [
      { exercise: "BB Bench Press", sets: [set(), set()] },
    ] },
  ];
  const g = gymHubSummary(gym, TODAY);
  assert.equal(g.state, "ready");
  assert.equal(g.nextRoutine.name, "Day 1 · Push 1");
  assert.equal(g.nextRoutine.assignedToday, true);
  // Quick log never eats the routine's sets, even assigned today.
  assert.deepEqual(g.sets, { planned: 5, done: 0, left: 5 });
  assert.ok(g.bodyLit > 0 && g.litGroups >= 1);
  assert.deepEqual(g.lastWorkout, { title: "Quick log", date: TODAY });
  assert.equal(g.ctaHref, "/gym");
  assert.match(g.line, /5 sets left/);
});

test("hub summary: rest day falls back to next in rotation", () => {
  const gym = gymWithPlan();
  gym.rotationNextId = "r2"; // finishing Day 1 advances the pointer
  gym.sessions = [
    { id: "s1", date: "2026-12-28", title: "Day 1 · Push 1", routineId: "r1",
      entries: [{ exercise: "BB Bench Press", sets: [set()] }] },
  ];
  const sunday = gymHubSummary(gym, "2027-01-03"); // Sunday, unassigned
  assert.equal(sunday.nextRoutine.name, "Day 2 · Pull 1");
  assert.equal(sunday.nextRoutine.assignedToday, false);
});

test("hub summary: active session wins with resume deep link", () => {
  const gym = gymWithPlan();
  gym.activeSession = {
    id: "a1", title: "Day 1 · Push 1", routineId: "r1", date: TODAY,
    startedAt: 0,
    entries: [
      { id: "x1", exercise: "BB Bench Press", sets: [set(), set(), set(false)] },
      { id: "x2", exercise: "Kickback", skipped: true, sets: [set(false)] },
    ],
  };
  const g = gymHubSummary(gym, TODAY);
  assert.equal(g.state, "active");
  assert.equal(g.resumeTitle, "Day 1 · Push 1");
  assert.deepEqual(g.sets, { planned: 3, done: 2, left: 1 }); // skipped excluded
  assert.equal(g.ctaHref, "/gym/session");
});

test("workoutsOnDay: only sessions with done sets become chips", () => {
  const gym = gymWithPlan();
  gym.sessions = [
    { id: "s1", date: TODAY, title: "Day 1 · Push 1", entries: [
      { exercise: "BB Bench Press", sets: [set(), set(), set(false)] },
    ] },
    { id: "s2", date: TODAY, title: "Quick log", entries: [
      { exercise: "Kickback", sets: [set(false)] },
    ] },
    { id: "s3", date: "2026-12-27", title: "Leg", entries: [
      { exercise: "Leg Press", sets: [set()] },
    ] },
  ];
  assert.deepEqual(workoutsOnDay(gym, TODAY),
    [{ title: "Day 1 · Push 1", sets: 2 }]);
  assert.deepEqual(workoutsOnDay(gym, "2026-12-25"), []);
});

test("units: kg identity, lb conversion, round-trip stable", () => {
  assert.equal(kgToDisplay(60, "kg"), 60);
  assert.equal(displayToKg(60, "kg"), 60);
  assert.equal(kgToDisplay(100, "lb"), 220.5);
  assert.equal(displayToKg(220.5, "lb"), 100.02);
  // Typed lb survives store→display exactly for plate weights.
  for (const lb of [45, 95, 135, 185, 225, 315])
    assert.equal(kgToDisplay(displayToKg(lb, "lb"), "lb"), lb, `${lb} lb`);
  assert.equal(displayToKg(0, "lb"), 0);
  assert.equal(displayToKg(-5, "kg"), 0);
});

test("units: formatting trims .0 and signs deltas", () => {
  assert.equal(fmtWeight(60, "kg"), "60 kg");
  assert.equal(fmtWeight(61.23, "lb"), "135 lb");
  assert.equal(fmtWeight(72.5, "kg"), "72.5 kg");
  assert.equal(fmtWeightDelta(1.2, "kg"), "+1.2 kg");
  assert.equal(fmtWeightDelta(-1.2, "kg"), "−1.2 kg");
  assert.equal(fmtWeightDelta(0, "kg"), "0 kg");
  assert.equal(fmtVolume(12480, "kg"), "12,480 kg");
  assert.match(fmtVolume(1000, "lb"), /2,205 lb/);
});

test("quick-log: bare weight uses settings unit, suffix wins", () => {
  assert.equal(parseQuickLog("bench 135 x 8 x 4", "lb").weightKg, 61.23);
  assert.equal(parseQuickLog("bench 135 x 8 x 4", "kg").weightKg, 135);
  assert.equal(parseQuickLog("bench 60 kg x 8 x 4", "lb").weightKg, 60);
  assert.equal(parseQuickLog("bench 135 lb x 8 x 4", "kg").weightKg, 61.23);
});

test("entrySummary honours display unit", () => {
  const entry = { exercise: "Bench", sets: [set(), set()] };
  assert.equal(entrySummary(entry), "60 kg × 8 × 2");
  assert.equal(entrySummary(entry, "lb"), "132.3 lb × 8 × 2");
});

test("settings validation: units/rest/modelView sanitised, round-trips", () => {
  const s = defaultState();
  s.gym.settings = { units: "lb", restSeconds: 150, modelView: "back" };
  const ok = validateAndMigrate(structuredClone(s));
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.state.gym.settings,
    { units: "lb", restSeconds: 150, modelView: "back" });

  const junk = defaultState();
  junk.gym.settings = { units: "stone", restSeconds: 99999, modelView: "side" };
  const r = validateAndMigrate(structuredClone(junk));
  assert.equal(r.ok, true);
  assert.equal(r.state.gym.settings.units, "kg");
  assert.equal(r.state.gym.settings.restSeconds, 600);
  assert.equal(r.state.gym.settings.modelView, undefined);

  const low = defaultState();
  low.gym.settings = { units: "kg", restSeconds: 3 };
  assert.equal(validateAndMigrate(structuredClone(low)).state.gym.settings.restSeconds, 15);
});
