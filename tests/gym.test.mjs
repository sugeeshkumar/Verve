// Gym mini-app slice (G1): additive state, old backups gain an empty
// gym, real gym data round-trips, junk is sanitised not fatal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";

const v1 = JSON.parse(readFileSync(new URL("./fixtures/v1-backup.json", import.meta.url)));

test("pre-Gym backups import unchanged and gain an empty gym", () => {
  const r = validateAndMigrate(structuredClone(v1));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.gym, emptyGym());
  assert.equal(r.state.days["2026-12-19"].journal, "We won a set! My legs are noodles.");
});

test("default state has an empty gym with kg/90s settings", () => {
  assert.deepEqual(defaultState().gym, emptyGym());
  assert.equal(emptyGym().settings.units, "kg");
  assert.equal(emptyGym().settings.restSeconds, 90);
});

test("gym routines/sessions/weight/goals round-trip", () => {
  const s = defaultState();
  s.gym.routines.push({ id: "r1", name: "Push",
    exercises: [{ id: "e1", name: "Bench press", sets: 4, reps: 8 }] });
  s.gym.sessions.push({ id: "s1", date: "2026-12-26", title: "Push", routineId: "r1",
    entries: [{ exercise: "Bench press",
      sets: [{ reps: 8, weightKg: 60, done: true }, { reps: 6, weightKg: 60, done: false }] }] });
  s.gym.bodyWeight.push({ id: "b1", date: "2026-12-26", kg: 71.5 });
  s.gym.goals.push({ id: "g1", title: "Bench 80", target: 80, current: 60, unit: "kg" });
  s.gym.settings = { units: "lb", restSeconds: 120 };
  const r = validateAndMigrate(structuredClone(s));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.gym, s.gym);
});

test("malformed gym entries are dropped/clamped, backup still imports", () => {
  const s = defaultState();
  s.gym = {
    routines: [{ id: "r1", name: "Push", exercises: [
      { id: "e1", name: "Bench", sets: 999, reps: -3 }, { name: "" }, "junk"] },
      { name: "no id" }],
    sessions: [
      { id: "s1", date: "2026-12-26", title: "Push", entries: [
        { exercise: "Bench", sets: [{ reps: 8, weightKg: 5000, done: true }] }] },
      { id: "s2", date: "not-a-date", title: "Bad", entries: [] }],
    bodyWeight: [{ id: "b1", date: "2026-12-26", kg: -5 }, { id: "b2", date: "2026-12-26", kg: 70 }],
    goals: [{ id: "g1", title: "", target: 1, current: 0, unit: "kg" }],
    settings: { units: "stone", restSeconds: 99999 },
  };
  const r = validateAndMigrate(structuredClone(s));
  assert.equal(r.ok, true);
  assert.equal(r.state.gym.routines.length, 1);
  assert.equal(r.state.gym.routines[0].exercises.length, 1);
  assert.equal(r.state.gym.routines[0].exercises[0].sets, 20);
  assert.equal(r.state.gym.routines[0].exercises[0].reps, 0); // G2: 0 = blank target
  assert.equal(r.state.gym.sessions.length, 1);
  assert.equal(r.state.gym.sessions[0].entries[0].sets[0].weightKg, 1000);
  assert.deepEqual(r.state.gym.bodyWeight.map((b) => b.kg), [70]);
  assert.equal(r.state.gym.goals.length, 0);
  assert.deepEqual(r.state.gym.settings, { units: "kg", restSeconds: 600 });
});

test("gym routes exist with their own shell; three is gym-only", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(read("../src/app/gym/layout.tsx"), /GymShell/);
  assert.match(read("../src/app/gym/layout.tsx"), /gym\.css/);
  assert.match(read("../src/features/gym/GymShell.tsx"), /← Verve/);
  assert.match(read("../src/features/gym/GymDashboard.tsx"), /BodyMap/);
  assert.doesNotMatch(read("../src/features/gym/GymDashboard.tsx"), /MuscleScene|three/);
  assert.match(read("../src/features/gym/BodyMap.tsx"), /Just trained/);
  assert.match(read("../NOTICE.md"), /CC BY 4\.0/);
  // Home launcher is registry-driven
  assert.match(read("../src/features/home/HomeView.tsx"), /MODULES/);
  assert.match(read("../src/lib/modules.ts"), /href: "\/gym"/);
});
