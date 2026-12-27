import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  muscleRecovery, platePlan, repRangeRecords, compareLastTwo,
  oneRmTable, unassignedExercises,
} from "../src/features/gym/body.ts";
import { weeklySets, setsOnDay, setsLeftToday, routineEntriesToday, routineExerciseDone } from "../src/features/gym/muscles.ts";
import { prBoard, sessionStats } from "../src/features/gym/progress.ts";
import { activeCounts, summarizeActive } from "../src/features/gym/session.ts";
import { emptyGym, validateAndMigrate, defaultState } from "../src/lib/store.ts";

const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, done: true, ...extra });
const ses = (id, date, entries) => ({ id, date, title: id, entries });

test("recovery: today full red, fades over ~72h, then rested green state", () => {
  const sessions = [
    ses("a", "2026-12-28", [{ exercise: "BB Bench Press", sets: [set(60, 8), set(65, 6), set(70, 4), set(70, 3)] }]),
    ses("b", "2026-12-27", [{ exercise: "Lat Pull Down", sets: [set(50, 10), set(50, 10), set(50, 10), set(50, 10)] }]),
    ses("c", "2026-12-26", [{ exercise: "Leg Press", sets: [set(150, 12), set(150, 12), set(150, 12), set(150, 12)] }]),
    ses("d", "2026-12-23", [{ exercise: "Barbell Curl", sets: [set(30, 10), set(30, 10)] }]),
  ];
  const r = muscleRecovery(sessions, "2026-12-28");
  assert.equal(r.chest.intensity, 1);
  assert.equal(r.chest.status, "just-trained");
  assert.equal(r.chest.setsThisWeek, 4);
  // 60*8+65*6+70*4+70*3 = 480+390+280+210
  assert.equal(r.chest.volumeThisWeekKg, 1360);
  assert.equal(r.back.intensity, 0.7);
  assert.equal(r.back.status, "recovering");
  assert.equal(r.legs.intensity, 0.45);
  assert.equal(r.arms.status, "recovering"); // secondary work from today's bench
  assert.equal(r.core.status, "untrained");
  assert.ok(r.shoulders.intensity > 0 && r.shoulders.intensity <= 0.55);
});

test("recovery: warm-up sets never redden; cardio light tint only", () => {
  const sessions = [ses("a", "2026-12-28", [
    { exercise: "BB Bench Press", sets: [set(40, 10, { warmup: true })] },
  ])];
  const r = muscleRecovery(sessions, "2026-12-28", [],
    [{ id: "c", date: "2026-12-28", kind: "treadmill", label: "Treadmill", minutes: 20 }]);
  assert.equal(r.chest.intensity, 0);
  assert.equal(r.chest.status, "untrained");
  assert.ok(r.legs.intensity > 0 && r.legs.intensity <= 0.35);
});

test("warm-up excluded from weekly sets, score sets, sets-left, PR, volume", () => {
  const sessions = [ses("a", "2026-12-28", [
    { exercise: "BB Bench Press", sets: [set(100, 5, { warmup: true }), set(60, 8), set(65, 6)] },
  ])];
  assert.equal(weeklySets(sessions, "2026-12-28").chest, 2);
  assert.equal(setsOnDay(sessions, "2026-12-28"), 2);
  assert.equal(setsLeftToday([{ name: "BB Bench Press", sets: 3 }],
    sessions[0].entries).done, 2);
  assert.equal(prBoard(sessions)[0].bestWeight.kg, 65);
  assert.equal(sessionStats(sessions[0]).volumeKg, 60 * 8 + 65 * 6);
  const gym = emptyGym();
  const active = {
    id: "x", title: "Push", date: "2026-12-28", startedAt: 0,
    entries: [{ id: "e", exercise: "BB Bench Press",
      sets: [set(40, 10, { warmup: true }), set(60, 8), { reps: 6, weightKg: 65, done: false }] }],
  };
  assert.deepEqual(activeCounts(active), { done: 1, total: 2 });
  const sum = summarizeActive(gym, active, 600000);
  assert.equal(sum.doneSets, 1);
  assert.equal(sum.volumeKg, 480);
});

test("plate calculator: 70kg = bar 20 + 25/side; lb and inexact honest", () => {
  const p = platePlan(70, "kg");
  assert.deepEqual(p.perSide, [{ plate: 25, count: 1 }]);
  assert.equal(p.exact, true);
  assert.deepEqual(platePlan(100, "kg").perSide,
    [{ plate: 25, count: 1 }, { plate: 15, count: 1 }]);
  assert.deepEqual(platePlan(135, "lb").perSide, [{ plate: 45, count: 1 }]);
  const odd = platePlan(71, "kg");
  assert.equal(odd.exact, false);
  assert.equal(odd.achievedDisplay, 70);
  assert.equal(platePlan(20, "kg"), null);
});

test("records per rep range, compare last two, 1RM table", () => {
  const sessions = [
    ses("a", "2026-12-21", [{ exercise: "BB Bench Press", exerciseId: "bb-bench-press",
      sets: [set(60, 8), set(65, 6), set(70, 4)] }]),
    ses("b", "2026-12-28", [{ exercise: "BB Bench Press", exerciseId: "bb-bench-press",
      sets: [set(62.5, 8), set(67.5, 6), set(72.5, 3), set(50, 12)] }]),
  ];
  const recs = repRangeRecords(sessions, "bb-bench-press");
  assert.deepEqual(recs.map((r) => [r.label, r.bestKg]),
    [["1–3 reps", 72.5], ["4–6 reps", 70], ["7–10 reps", 62.5], ["11–15 reps", 50]]);
  const cmp = compareLastTwo(sessions, "bb-bench-press");
  assert.equal(cmp.latest.topKg, 72.5);
  assert.equal(cmp.topDeltaKg, 2.5);
  // latest vol 500+405+217.5+600=1722.5→1723? rounded in compare
  assert.equal(cmp.latest.volumeKg, 1723);
  assert.equal(cmp.previous.volumeKg, 480 + 390 + 280);
  assert.deepEqual(oneRmTable(100).at(-1), { pct: 100, kg: 100 });
  assert.deepEqual(oneRmTable(80)[4], { pct: 70, kg: 56 });
});

test("unassigned exercises detected, assigned custom clears them", () => {
  const sessions = [ses("a", "2026-12-28", [
    { exercise: "Zercher Carry Thing", sets: [set(40, 8)] },
    { exercise: "BB Bench Press", sets: [set(60, 8)] },
  ])];
  assert.deepEqual(unassignedExercises(sessions), ["Zercher Carry Thing"]);
  assert.deepEqual(unassignedExercises(sessions,
    [{ id: "c", name: "Zercher Carry Thing", primary: "legs", secondary: [], equipment: "" }]), []);
});

test("warmup flag survives validation round-trip; junk dropped", () => {
  const s = defaultState();
  s.gym.sessions = [ses("a", "2026-12-28", [
    { exercise: "Bench", sets: [set(40, 10, { warmup: true }), set(60, 8)] },
  ])];
  s.gym.activeSession = {
    id: "x", title: "Push", date: "2026-12-28", startedAt: 1,
    entries: [{ id: "e", exercise: "Bench", sets: [set(40, 10, { warmup: true })] }],
  };
  const r = validateAndMigrate(JSON.parse(JSON.stringify(s)));
  assert.equal(r.ok, true);
  assert.equal(r.state.gym.sessions[0].entries[0].sets[0].warmup, true);
  assert.equal(r.state.gym.sessions[0].entries[0].sets[1].warmup, undefined);
  assert.equal(r.state.gym.activeSession.entries[0].sets[0].warmup, true);
});

test("2D body map replaces 3D: no three/model in Gym Today, both figures", () => {
  const dash = readFileSync(new URL("../src/features/gym/GymDashboard.tsx", import.meta.url), "utf8");
  const map = readFileSync(new URL("../src/features/gym/BodyMap.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(dash, /MuscleScene|three|human-muscle/);
  assert.match(map, /title="Front"/);
  assert.match(map, /title="Back"/);
  assert.match(map, /Just trained/);
  assert.match(dash, /gym-quicklog/);
});

test("setsLeftCopy: zero-exercise routine is never 'complete'", async () => {
  const { setsLeftCopy } = await import("../src/features/gym/muscles.ts");
  assert.equal(setsLeftCopy({ planned: 0, done: 0, left: 0 }, "Circuit"),
    "No exercises yet — add some in Plan");
  assert.match(setsLeftCopy({ planned: 12, done: 12, left: 0 }, "Push"), /All 12 sets done/);
  assert.equal(setsLeftCopy({ planned: 12, done: 5, left: 7 }, "Push"), "7 sets left · 5/12 done");
  assert.equal(setsLeftCopy({ planned: 3, done: 2, left: 1 }, "Push"), "1 set left · 2/3 done");
});

test("checklist: other-routine sets today don't tick tomorrow's routine", () => {
  // Sugeesh 2026-12-27: Cable Push Down logged in today's Circuit must
  // not tick Day 1 Push 1 (next in rotation) or eat its 27 sets.
  const push1 = [
    { name: "Skullcrushers", sets: 3 }, { name: "DB/Cable Overhead Tri Extn", sets: 3 },
    { name: "BB Bench Press", sets: 3 }, { name: "Inc DB Press", sets: 3 },
    { name: "Inc DB Flies", sets: 3 }, { name: "High Pulley Cable/ Machine Flies", sets: 3 },
    { name: "Kickback", sets: 3 }, { name: "Cable Push Down", sets: 3 },
    { name: "Reverse Push Down", sets: 3 },
  ];
  const sessions = [
    { id: "c", date: "2026-12-27", title: "Circuit", routineId: "circuit",
      entries: [{ exercise: "Cable Push Down", sets: [set(20, 12), set(20, 12), set(20, 10)] }] },
    { id: "q", date: "2026-12-27", title: "Quick log",
      entries: [{ exercise: "BB Bench Press", sets: [set(60, 8)] }] },
  ];
  const entries = routineEntriesToday(sessions, undefined, "push1", "2026-12-27");
  assert.deepEqual(entries, []);
  assert.deepEqual(setsLeftToday(push1, entries), { planned: 27, done: 0, left: 27 });
  assert.equal(routineExerciseDone(push1[7], entries), false);
});

test("checklist: routine's own session + active session tick it", () => {
  const push1 = [{ name: "Cable Push Down", sets: 3 }, { name: "Kickback", sets: 3 }];
  const sessions = [
    { id: "p", date: "2026-12-28", title: "Day 1 · Push 1", routineId: "push1",
      entries: [{ exercise: "Cable Push Down", sets: [set(20, 12), set(20, 12), set(20, 10)] }] },
    { id: "old", date: "2026-12-21", title: "Day 1 · Push 1", routineId: "push1",
      entries: [{ exercise: "Kickback", sets: [set(10, 12), set(10, 12), set(10, 12)] }] },
  ];
  let entries = routineEntriesToday(sessions, undefined, "push1", "2026-12-28");
  assert.equal(routineExerciseDone(push1[0], entries), true);
  assert.equal(routineExerciseDone(push1[1], entries), false); // last week doesn't count
  assert.deepEqual(setsLeftToday(push1, entries), { planned: 6, done: 3, left: 3 });
  // Active session for the same routine counts; another routine's doesn't.
  const active = { id: "a", title: "Day 1 · Push 1", routineId: "push1",
    date: "2026-12-28", startedAt: 0,
    entries: [{ id: "e", exercise: "Kickback",
      sets: [set(10, 12), set(10, 12), { weightKg: 10, reps: 12, done: false }] },
      { id: "s", exercise: "Cable Push Down", skipped: true, sets: [set(20, 12)] }] };
  entries = routineEntriesToday(sessions, active, "push1", "2026-12-28");
  assert.deepEqual(setsLeftToday(push1, entries), { planned: 6, done: 5, left: 1 });
  assert.equal(routineExerciseDone(push1[1], entries), false); // 2/3 not ticked yet
  assert.deepEqual(
    routineEntriesToday([], { ...active, routineId: "circuit" }, "push1", "2026-12-28"), []);
});
