// G3: session logger lifecycle — start/prefill, finish/discard,
// rotation advance, rest-timer math, PR detection, validation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";
import { nextInRotation, seedSugeeshPlan } from "../src/features/gym/library.ts";
import {
  activeCounts, addExerciseToActive, adjustRest, clearRest,
  detectPRs, discardActiveSession, finishActiveSession,
  lastPerformance, prefillSets, restRemainingSeconds,
  startFreestyleSession, startRest, startSessionFromRoutine,
} from "../src/features/gym/session.ts";

let n = 0;
const makeId = () => `id-${++n}`;
const T0 = Date.parse("2026-12-26T10:00:00");

function gymWithPlanAndHistory() {
  const gym = emptyGym();
  seedSugeeshPlan(gym, makeId);
  gym.sessions.push({
    id: "old", date: "2026-12-24", title: "Day 1 · Push 1",
    routineId: gym.routines[0].id,
    entries: [
      { exercise: "BB Bench Press", exerciseId: "bb-bench-press",
        sets: [
          { reps: 8, weightKg: 60, done: true },
          { reps: 7, weightKg: 60, done: true },
          { reps: 6, weightKg: 55, done: true },
        ] },
      { exercise: "Kickback",
        sets: [{ reps: 12, weightKg: 10, done: true }] },
    ],
  });
  return gym;
}

test("start from routine prefills exercises, targets and last weights", () => {
  const gym = gymWithPlanAndHistory();
  const active = startSessionFromRoutine(gym, gym.routines[0], "2026-12-26", T0, makeId);
  assert.equal(gym.activeSession, active);
  assert.equal(active.routineId, gym.routines[0].id);
  assert.equal(active.entries.length, 9);
  const bench = active.entries.find((e) => e.exerciseId === "bb-bench-press");
  assert.deepEqual(bench.sets.map((s) => [s.weightKg, s.reps, s.done]),
    [[60, 8, false], [60, 7, false], [55, 6, false]]);
  const skull = active.entries[0];
  assert.deepEqual(skull.sets.map((s) => s.weightKg), [0, 0, 0]); // no history
  assert.match(active.entries.at(-1).note, /Superset/);
});

test("last performance matches by id or name, done sets only", () => {
  const gym = gymWithPlanAndHistory();
  const byId = lastPerformance(gym.sessions, "Bench", "bb-bench-press");
  assert.equal(byId.topWeightKg, 60);
  assert.equal(byId.summary, "60 kg × 8, 7, 6");
  const byName = lastPerformance(gym.sessions, "kickback");
  assert.equal(byName.date, "2026-12-24");
  assert.equal(lastPerformance(gym.sessions, "Deadlift"), null);
  assert.deepEqual(prefillSets(2, 10, byId).map((s) => s.reps), [10, 10]); // target wins
});

test("finish commits done sets only, duration, rotation advance, clears active", () => {
  const gym = gymWithPlanAndHistory();
  const active = startSessionFromRoutine(gym, gym.routines[2], "2026-12-26", T0, makeId); // Leg
  const legPress = active.entries.find((e) => e.exerciseId === "leg-press");
  legPress.sets.forEach((s) => { s.weightKg = 150; s.reps = 12; s.done = true; });
  active.entries[0].skipped = true; // squats skipped
  active.entries[1].sets[0].done = true; // one leg extension set
  const result = finishActiveSession(gym, T0 + 52 * 60000, makeId);
  assert.ok(result);
  assert.equal(gym.activeSession, undefined);
  assert.equal(result.session.routineId, gym.routines[2].id);
  assert.equal(result.session.durationMin, 52);
  assert.deepEqual(result.session.entries.map((e) => e.exercise),
    ["Leg Extension", "Leg Press"]);
  assert.equal(result.summary.doneSets, 4);
  assert.equal(result.summary.volumeKg, 150 * 12 * 3);
  assert.ok(result.summary.musclesLit.includes("legs"));
  assert.equal(gym.rotationNextId, gym.routines[3].id); // Day 4 next
  assert.equal(nextInRotation(gym).id, gym.routines[3].id); // pointer wins
});

test("finish with nothing ticked keeps the active session", () => {
  const gym = gymWithPlanAndHistory();
  startFreestyleSession(gym, "2026-12-26", T0, makeId);
  assert.equal(finishActiveSession(gym, T0 + 60000, makeId), null);
  assert.ok(gym.activeSession);
  discardActiveSession(gym);
  assert.equal(gym.activeSession, undefined);
});

test("freestyle + add exercise mid-session prefills from history", () => {
  const gym = gymWithPlanAndHistory();
  const active = startFreestyleSession(gym, "2026-12-26", T0, makeId);
  const entry = addExerciseToActive(active, gym.sessions, "BB Bench Press", "bb-bench-press", makeId);
  assert.equal(entry.sets[0].weightKg, 60);
  assert.deepEqual(activeCounts(active), { done: 0, total: 3 });
});

test("rest timer math is timestamp-based and adjustable", () => {
  const gym = emptyGym();
  const active = startFreestyleSession(gym, "2026-12-26", T0, makeId);
  startRest(active, 90, T0);
  assert.equal(restRemainingSeconds(active, T0), 90);
  assert.equal(restRemainingSeconds(active, T0 + 61000), 29); // backgrounded a minute
  adjustRest(active, 15, T0 + 61000);
  assert.equal(restRemainingSeconds(active, T0 + 61000), 44);
  adjustRest(active, -120, T0 + 61000);
  assert.equal(restRemainingSeconds(active, T0 + 61000), 0); // clamped at now
  clearRest(active);
  assert.equal(restRemainingSeconds(active, T0), 0);
});

test("PR detection needs a previous best to beat", () => {
  const gym = gymWithPlanAndHistory();
  const prs = detectPRs(gym.sessions, [
    { exercise: "BB Bench Press", exerciseId: "bb-bench-press",
      sets: [{ reps: 5, weightKg: 65, done: true }] },
    { exercise: "Deadlift", exerciseId: "deadlift",
      sets: [{ reps: 5, weightKg: 140, done: true }] }, // first time: not a PR
    { exercise: "Kickback", sets: [{ reps: 12, weightKg: 10, done: true }] }, // equal: not a PR
  ]);
  assert.deepEqual(prs, [{ exercise: "BB Bench Press", weightKg: 65, previousKg: 60 }]);
});

test("active session round-trips export/import; junk is sanitised", () => {
  const s = defaultState();
  const gym = gymWithPlanAndHistory();
  s.gym = gym;
  const active = startSessionFromRoutine(s.gym, s.gym.routines[0], "2026-12-26", T0, makeId);
  active.entries[2].sets[0].done = true;
  startRest(active, 90, T0);
  const r = validateAndMigrate(structuredClone(s));
  assert.equal(r.ok, true);
  assert.equal(r.state.gym.activeSession.title, "Day 1 · Push 1");
  assert.equal(r.state.gym.activeSession.entries.length, 9);
  assert.equal(r.state.gym.activeSession.entries[2].sets[0].done, true);
  assert.equal(r.state.gym.activeSession.restEndsAt, T0 + 90000);

  const junk = defaultState();
  junk.gym.activeSession = { id: 42, entries: "nope" };
  const r2 = validateAndMigrate(structuredClone(junk));
  assert.equal(r2.ok, true);
  assert.equal(r2.state.gym.activeSession, undefined);

  const junk2 = defaultState();
  junk2.gym.activeSession = {
    id: "a", title: "", date: "2026-12-26", startedAt: T0,
    entries: [{ exercise: "Bench", sets: [{ reps: -5, weightKg: 99999, done: "yes" }] },
              { exercise: "  ", sets: [] }],
    restEndsAt: "soon",
  };
  const r3 = validateAndMigrate(structuredClone(junk2));
  assert.equal(r3.state.gym.activeSession.entries.length, 1);
  assert.deepEqual(r3.state.gym.activeSession.entries[0].sets,
    [{ reps: 0, weightKg: 1000, done: false }]);
  assert.equal(r3.state.gym.activeSession.restEndsAt, undefined);
});

test("old backups without activeSession import unchanged", () => {
  const s = defaultState();
  delete s.gym.activeSession;
  const r = validateAndMigrate(structuredClone(s));
  assert.equal(r.ok, true);
  assert.equal(r.state.gym.activeSession, undefined);
});
