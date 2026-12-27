// G4: history, PRs/1RM, progression series, weekly trend, heatmap/
// streaks, body weight, goals, validation of new goal/bodyweight data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAndMigrate, defaultState, emptyGym } from "../src/lib/store.ts";
import {
  bodyWeightSummary, est1RM, exerciseSeries, goalProgress, heatmap,
  historyList, prBoard, prEvents, removeSession, restoreSession,
  sessionStats, streaks, trainedExercises, upsertBodyWeight, weeklyTrend,
} from "../src/features/gym/progress.ts";

const set = (weightKg, reps, done = true) => ({ weightKg, reps, done });

// Mon 2026-12-07, Wed 09, Mon 14, Mon 21 (bench progress), Sat 26 today.
function sessions() {
  return [
    { id: "s1", date: "2026-12-07", title: "Day 1 · Push 1", durationMin: 55,
      entries: [
        { exercise: "BB Bench Press", exerciseId: "bb-bench-press",
          sets: [set(60, 8), set(60, 7), set(55, 8)] },
        { exercise: "Kickback", sets: [set(10, 12), set(10, 12)] },
      ] },
    { id: "s2", date: "2026-12-09", title: "Day 3 · Leg",
      entries: [
        { exercise: "Leg Press", exerciseId: "leg-press",
          sets: [set(150, 12), set(150, 10), set(999, 1, false)] },
      ] },
    { id: "s3", date: "2026-12-14", title: "Day 1 · Push 1",
      entries: [
        { exercise: "BB Bench Press", exerciseId: "bb-bench-press",
          sets: [set(65, 6), set(60, 8)] },
      ] },
    { id: "s4", date: "2026-12-21", title: "Quick log",
      entries: [
        { exercise: "Bench", sets: [set(70, 3)] }, // quick log, no id
        { exercise: "BB Bench Press", exerciseId: "bb-bench-press",
          sets: [set(67.5, 5)] },
      ] },
  ];
}
const TODAY = "2026-12-26"; // Saturday

test("est1RM: Epley, true single is itself, junk is 0", () => {
  assert.equal(est1RM(100, 1), 100);
  assert.equal(est1RM(60, 8), 76); // 60 * (1 + 8/30)
  assert.equal(est1RM(0, 8), 0);
  assert.equal(est1RM(60, 0), 0);
});

test("history newest first; session stats count done sets only", () => {
  const list = historyList(sessions());
  assert.deepEqual(list.map((s) => s.id), ["s4", "s3", "s2", "s1"]);
  const leg = sessionStats(sessions()[1]);
  assert.equal(leg.doneSets, 2); // 999 kg unticked set ignored
  assert.equal(leg.volumeKg, 150 * 12 + 150 * 10);
  assert.deepEqual(leg.muscles, ["legs"]);
  const push = sessionStats(sessions()[0]);
  assert.deepEqual(push.muscles, ["chest", "arms"]);
});

test("remove/restore session keeps position, restore is idempotent", () => {
  const all = sessions();
  const { sessions: next, removed } = removeSession(all, "s2");
  assert.deepEqual(next.map((s) => s.id), ["s1", "s3", "s4"]);
  assert.deepEqual(restoreSession(next, removed).map((s) => s.id),
    ["s1", "s2", "s3", "s4"]);
  assert.equal(restoreSession(all, removed), all); // already present
  assert.equal(removeSession(all, "nope").removed, null);
});

test("PR board: best weight/1RM/set+session volume per exercise", () => {
  const board = prBoard(sessions());
  const bench = board.find((p) => p.key === "bb-bench-press");
  assert.equal(bench.bestWeight.kg, 67.5);
  assert.equal(bench.bestWeight.date, "2026-12-21");
  assert.equal(bench.best1RM.kg, 78.8); // 67.5 × 5, Epley
  assert.equal(bench.sessions, 3);
  const leg = board.find((p) => p.key === "leg-press");
  assert.equal(leg.bestWeight.kg, 150);
  assert.equal(leg.bestSetVolume.kg, 1800);
  assert.equal(leg.bestSessionVolume.kg, 3300);
  // Most recent PR first: bench (21st) ahead of leg press (9th).
  assert.equal(board[0].key, "bb-bench-press"); // 21st PR; quick-log Bench same day
  assert.ok(board.findIndex((p) => p.key === "bb-bench-press")
    < board.findIndex((p) => p.key === "leg-press"));
});

test("PR events: baseline is not a PR, strictly-better only", () => {
  const events = prEvents(sessions());
  // Bench 60 (baseline) -> 65 on 14th is a weight PR. 67.5 on 21st too.
  const benchEvents = events.filter((e) => e.key === "bb-bench-press");
  assert.deepEqual(benchEvents.map((e) => [e.date, e.kind, e.kg, e.previousKg]),
    [["2026-12-21", "weight", 67.5, 65], ["2026-12-14", "weight", 65, 60]]);
  assert.equal(events.some((e) => e.key === "leg-press"), false);
  // Equal weight, more reps -> 1RM PR event.
  const repPR = prEvents([
    { id: "a", date: "2026-12-01", title: "x",
      entries: [{ exercise: "Squat", sets: [set(100, 3)] }] },
    { id: "b", date: "2026-12-08", title: "x",
      entries: [{ exercise: "Squat", sets: [set(100, 5)] }] },
  ]);
  assert.equal(repPR.length, 1);
  assert.equal(repPR[0].kind, "1rm");
});

test("exercise series merges same-day, trained list by recency", () => {
  const series = exerciseSeries(sessions(), "bb-bench-press");
  assert.deepEqual(series.map((p) => [p.date, p.topWeightKg, p.sets]),
    [["2026-12-07", 60, 3], ["2026-12-14", 65, 2], ["2026-12-21", 67.5, 1]]);
  assert.equal(series[0].volumeKg, 60 * 8 + 60 * 7 + 55 * 8);
  const trained = trainedExercises(sessions());
  assert.equal(trained[0].lastDate, "2026-12-21");
  assert.ok(trained.some((t) => t.key === "leg-press"));
});

test("weekly trend: volume/sets/group sets per Mon-start week", () => {
  const trend = weeklyTrend(sessions(), TODAY, 4);
  assert.equal(trend.length, 4);
  assert.equal(trend.at(-1).weekStart, "2026-12-21");
  assert.equal(trend.at(-1).sessions, 1);
  assert.equal(trend.at(-1).volumeKg, 548); // rounded
  const legWeek = trend.find((w) => w.weekStart === "2026-12-07");
  assert.equal(legWeek.sessions, 2);
  assert.equal(legWeek.groupSets.legs, 2); // primary 1/set
  assert.equal(legWeek.groupSets.chest, 3);
  assert.equal(legWeek.groupSets.shoulders, 1.5); // secondary 0.5/set
});

test("heatmap shape, future cells, streaks", () => {
  const heat = heatmap(sessions(), TODAY, 12);
  assert.equal(heat.length, 12);
  assert.ok(heat.every((w) => w.length === 7));
  const flat = heat.flat();
  assert.equal(flat.find((c) => c.date === "2026-12-07").sets, 5);
  assert.equal(flat.find((c) => c.date === "2026-12-27").future, true);
  assert.equal(flat.find((c) => c.date === TODAY).future, false);

  const st = streaks(sessions(), TODAY);
  assert.equal(st.totalSessions, 4);
  assert.equal(st.trainingDays, 4);
  assert.equal(st.sessionsThisWeek, 1);
  assert.equal(st.currentWeekStreak, 3); // weeks of 7, 14, 21 Dec
  assert.equal(st.currentDayStreak, 0); // last trained Monday
  const consecutive = streaks([
    { id: "a", date: "2026-12-24", title: "x", entries: [] },
    { id: "b", date: "2026-12-25", title: "x", entries: [] },
    { id: "c", date: "2026-12-26", title: "x", entries: [] },
  ], TODAY);
  assert.equal(consecutive.currentDayStreak, 3);
  assert.equal(consecutive.longestDayStreak, 3);
  // Yesterday counts so the streak survives before today's workout.
  assert.equal(streaks(sessions().slice(0, 1), "2026-12-08").currentDayStreak, 1);
});

test("body weight: upsert replaces same day, summary changes", () => {
  let n = 0; const makeId = () => `bw-${++n}`;
  let entries = upsertBodyWeight([], "2026-11-26", 70, makeId);
  entries = upsertBodyWeight(entries, "2026-12-20", 71.5, makeId);
  entries = upsertBodyWeight(entries, "2026-12-26", 72.4, makeId);
  entries = upsertBodyWeight(entries, "2026-12-26", 72.1, makeId); // replace
  assert.equal(entries.length, 3);
  const sum = bodyWeightSummary(entries);
  assert.equal(sum.latest.kg, 72.1);
  assert.equal(sum.changeKg, 0.6);
  assert.equal(sum.change30Kg, 2.1); // vs 26 Nov entry
  assert.deepEqual(bodyWeightSummary([]),
    { latest: null, changeKg: null, change30Kg: null });
});

test("goals: exercise/frequency/bodyweight derived, manual honest", () => {
  const bw = [{ id: "b1", date: "2026-12-26", kg: 72 }];
  const benchGoal = goalProgress(
    { id: "g1", title: "Bench 100", target: 100, current: 0, unit: "kg",
      kind: "exercise", exerciseId: "bb-bench-press", exerciseName: "BB Bench Press" },
    sessions(), bw, TODAY);
  assert.equal(benchGoal.current, 67.5);
  assert.equal(benchGoal.pct, 0.675);
  assert.equal(benchGoal.achieved, false);
  assert.equal(benchGoal.derived, true);

  const freq = goalProgress(
    { id: "g2", title: "5x", target: 5, current: 0, unit: "days/week", kind: "frequency" },
    sessions(), bw, TODAY);
  assert.equal(freq.current, 1); // only Mon 21st this week
  assert.match(freq.label, /1 \/ 5/);

  // Cutting goal: start 75 -> target 70, now 72 = 60% there.
  const cut = goalProgress(
    { id: "g3", title: "Cut", target: 70, current: 75, unit: "kg",
      kind: "bodyweight", start: 75 },
    sessions(), bw, TODAY);
  assert.equal(cut.pct, 0.6);
  const gain = goalProgress(
    { id: "g4", title: "Gain", target: 80, current: 70, unit: "kg",
      kind: "bodyweight", start: 70 },
    sessions(), bw, TODAY);
  assert.equal(gain.pct, 0.2);
  const noWeighIn = goalProgress(
    { id: "g5", title: "BW", target: 80, current: 0, unit: "kg", kind: "bodyweight" },
    sessions(), [], TODAY);
  assert.equal(noWeighIn.pct, 0);
  assert.match(noWeighIn.label, /no weigh-in/);

  const manual = goalProgress(
    { id: "g6", title: "Pull-ups", target: 20, current: 12, unit: "reps" },
    sessions(), bw, TODAY);
  assert.equal(manual.pct, 0.6);
  assert.equal(manual.derived, false);
});

test("validation: goal kinds/bodyweight sanitised, old backups import", () => {
  const state = defaultState();
  const raw = JSON.parse(JSON.stringify(state));
  raw.gym.bodyWeight = [
    { id: "b2", date: "2026-12-26", kg: 72.44 },
    { id: "b1", date: "2026-12-01", kg: 70 },
    { id: "bad", date: "26-12-2026", kg: 70 },
    { id: "bad2", date: "2026-12-02", kg: -5 },
  ];
  raw.gym.goals = [
    { id: "g1", title: "Bench 100", target: 100, current: 0, unit: "kg",
      kind: "exercise", exerciseId: "bb-bench-press", exerciseName: "BB Bench Press" },
    { id: "g2", title: "Junk kind", target: -3, current: "x", unit: 5, kind: "evil" },
    { id: "g3", title: "Cut", target: 70, current: 75, unit: "kg",
      kind: "bodyweight", start: 75 },
  ];
  const res = validateAndMigrate(raw);
  assert.equal(res.ok, true);
  assert.deepEqual(res.state.gym.bodyWeight.map((b) => [b.date, b.kg]),
    [["2026-12-01", 70], ["2026-12-26", 72.4]]); // sorted, rounded, junk dropped
  assert.equal(res.state.gym.goals[0].kind, "exercise");
  assert.equal(res.state.gym.goals[1].kind, undefined); // loads as manual
  assert.equal(res.state.gym.goals[1].target, 0);
  assert.equal(res.state.gym.goals[2].start, 75);

  // Pre-G4 backup: gym without goals/bodyWeight fields at all.
  const old = JSON.parse(JSON.stringify(state));
  delete old.gym.goals; delete old.gym.bodyWeight;
  const oldRes = validateAndMigrate(old);
  assert.equal(oldRes.ok, true);
  assert.deepEqual(oldRes.state.gym.goals, []);
  assert.deepEqual(oldRes.state.gym.bodyWeight, []);

  // Export round-trip carries G4 data.
  const round = validateAndMigrate(JSON.parse(JSON.stringify(res.state)));
  assert.equal(round.ok, true);
  assert.deepEqual(round.state.gym.goals, res.state.gym.goals);
  assert.deepEqual(round.state.gym.bodyWeight, res.state.gym.bodyWeight);
  assert.equal(emptyGym().goals.length, 0);
});

test("Progress has no Total weight moved card or weekly graph (Sugeesh 2026-12-27)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/features/gym/GymProgress.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /Total weight moved/);
  assert.doesNotMatch(src, /Weekly volume/);
  // Sets-per-week muscle trend and volume maths elsewhere stay.
  assert.match(src, /Sets per week/);
  assert.match(src, /fmtVolume\(stats\.volumeKg/); // history rows
});
