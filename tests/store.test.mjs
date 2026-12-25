// Phase 8 — persistence, dates, themes, XP/levels/streaks, export/import
// round-trips. Node's built-in runner, no dependencies.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  STORAGE_KEY, BACKUP_KEY, addDays, clearAllData, defaultState, doneCount,
  emptyDay, greetingForHour, levelFor, load, plannerDate, save, streakFor,
  plansForDay, themeForHour, totalXp, validateAndMigrate,
} from "../src/lib/store.ts";

const v1 = JSON.parse(readFileSync(new URL("./fixtures/v1-backup.json", import.meta.url)));

// Minimal localStorage stub
function makeStorage({ failSet = false } = {}) {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (failSet) throw new Error("QuotaExceededError");
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
  };
}

beforeEach(() => {
  globalThis.localStorage = makeStorage();
});

// ── persistence ──────────────────────────────────────────────────────────────

test("fresh load when nothing is stored", () => {
  const r = load();
  assert.equal(r.status, "fresh");
  assert.equal(r.state.version, 2);
  assert.ok(r.state.habits.length > 0);
});

test("save then load round-trips the whole state", () => {
  const state = defaultState();
  state.days["2026-12-25"] = { ...emptyDay(), journal: "Christmas journal 🎄", water: 6 };
  state.skills.push({
    id: "sk1", name: "Piano", icon: "🎹", targetMinutes: 600,
    sessions: [{ id: "s1", date: "2026-12-25", minutes: 30, note: "scales" }],
  });
  state.plans.push({ id: "p1", title: "Trip", date: "2027-01-10", note: "", done: false });
  state.money.push({
    id: "m1", date: "2026-12-25", label: "Chai", amount: 40, type: "out", category: "🍚 Food",
  });
  assert.equal(save(state), true);
  const r = load();
  assert.equal(r.status, "loaded");
  assert.deepEqual(r.state, state);
});

test("export JSON re-imports identically (v2 round-trip)", () => {
  const state = defaultState();
  state.days["2026-12-25"] = { ...emptyDay(), journal: "export me", focus: "ship Verve" };
  const exported = JSON.stringify(state, null, 2); // what exportData downloads
  const r = validateAndMigrate(JSON.parse(exported));
  assert.equal(r.ok, true);
  assert.equal(r.migratedFrom, 2);
  assert.deepEqual(r.state, state);
});

test("v1 data in storage migrates and keeps a pre-migration backup", () => {
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(v1));
  const r = load();
  assert.equal(r.status, "migrated");
  assert.equal(r.state.version, 2);
  assert.equal(r.state.days["2026-12-19"].journal, "We won a set! My legs are noodles.");
  const backup = globalThis.localStorage.getItem(BACKUP_KEY);
  assert.ok(backup, "pre-migration backup written");
  assert.equal(JSON.parse(backup).version, 1);
});

test("corrupt JSON is reported and raw data preserved, never overwritten", () => {
  globalThis.localStorage.setItem(STORAGE_KEY, "{not json!!");
  const r = load();
  assert.equal(r.status, "corrupt");
  assert.equal(r.raw, "{not json!!");
  // load() must not touch storage
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEY), "{not json!!");
});

test("valid JSON with wrong shape is corrupt, not silently reset", () => {
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, habits: "nope", days: {} }));
  const r = load();
  assert.equal(r.status, "corrupt");
  assert.ok(r.errors.length > 0);
});

test("save failure is reported, not swallowed", () => {
  globalThis.localStorage = makeStorage({ failSet: true });
  assert.equal(save(defaultState()), false);
});

test("clearAllData removes state and migration backup", () => {
  globalThis.localStorage.setItem(STORAGE_KEY, "{}");
  globalThis.localStorage.setItem(BACKUP_KEY, "{}");
  clearAllData();
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEY), null);
  assert.equal(globalThis.localStorage.getItem(BACKUP_KEY), null);
});

test("junk fields are dropped, good fields kept (defensive validation)", () => {
  const r = validateAndMigrate({
    version: 2,
    settings: { name: "Sugeesh", themeMode: "auto", fixedTheme: "meadow", waterGoal: 8, evil: true },
    habits: [{ id: "h1", name: "Walk", icon: "🚶", xp: 10, hacked: 1 }],
    days: {
      "2026-12-25": {
        mood: 4, energy: 3, water: 5, sleepMinutes: 420,
        goodThings: ["a", "b", "c"], journal: "hi", doneHabits: ["h1"],
        habitXp: { h1: 10, bad: "x" }, focus: "focus", extra: [1, 2],
      },
    },
    goals: [], books: [], money: [], skills: [], plans: [],
    unexpectedTopLevel: { nested: true },
  });
  assert.equal(r.ok, true);
  assert.equal(r.state.settings.evil, undefined);
  assert.equal(r.state.habits[0].hacked, undefined);
  assert.deepEqual(r.state.days["2026-12-25"].habitXp, { h1: 10 });
  assert.equal(r.state.days["2026-12-25"].focus, "focus");
  assert.equal(r.state.unexpectedTopLevel, undefined);
});

// ── dates ────────────────────────────────────────────────────────────────────

test("planner day rolls over at 4am, not midnight", () => {
  assert.equal(plannerDate(new Date(2026, 11, 25, 3, 59)), "2026-12-24");
  assert.equal(plannerDate(new Date(2026, 11, 25, 4, 0)), "2026-12-25");
  assert.equal(plannerDate(new Date(2026, 11, 25, 23, 30)), "2026-12-25");
  assert.equal(plannerDate(new Date(2027, 0, 1, 2, 0)), "2026-12-31");
});

test("addDays crosses month, year and leap boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-01-01", -1), "2026-12-31");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29"); // leap year
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2026-12-25", 7), "2027-01-01");
});

// ── themes & greetings ───────────────────────────────────────────────────────

test("theme follows the day at the right hours; Christmas is manual-only", () => {
  assert.equal(themeForHour(4), "night");
  assert.equal(themeForHour(5), "meadow");
  assert.equal(themeForHour(10), "meadow");
  assert.equal(themeForHour(11), "coral");
  assert.equal(themeForHour(15), "coral");
  assert.equal(themeForHour(16), "koi");
  assert.equal(themeForHour(19), "koi");
  assert.equal(themeForHour(20), "night");
  assert.equal(themeForHour(0), "night");
  for (let h = 0; h < 24; h++) assert.notEqual(themeForHour(h), "christmas");
});

test("greetings match the hour", () => {
  assert.equal(greetingForHour(8), "Good morning");
  assert.equal(greetingForHour(13), "Good afternoon");
  assert.equal(greetingForHour(18), "Good evening");
  assert.equal(greetingForHour(23), "Good night");
  assert.equal(greetingForHour(2), "Good night");
});

// ── XP, levels, streaks ──────────────────────────────────────────────────────

test("levels progress and cap at Elderwood", () => {
  assert.equal(levelFor(0).current.name, "Seedling");
  assert.equal(levelFor(99).current.name, "Seedling");
  assert.equal(levelFor(100).current.name, "Sprout");
  assert.equal(levelFor(1500).current.name, "Wildwood");
  const top = levelFor(99999);
  assert.equal(top.current.name, "Elderwood");
  assert.equal(top.next, null);
  assert.equal(top.progress, 1);
  assert.equal(levelFor(200).progress, 0.5); // halfway Sprout→Meadow
});

test("doneCount ignores deleted habits; totalXp still honours history", () => {
  const state = defaultState();
  const day = { ...emptyDay(), doneHabits: [state.habits[0].id, "deleted-habit"] };
  state.days["2026-12-25"] = day;
  assert.equal(doneCount(state, day), 1);
  assert.equal(totalXp(state), state.habits[0].xp + 10);
});

test("streak counts back from today, or yesterday if today is untouched", () => {
  const state = defaultState();
  const done = { ...emptyDay(), doneHabits: [state.habits[0].id] };
  state.days["2026-12-23"] = done;
  state.days["2026-12-24"] = done;
  assert.equal(streakFor(state, "2026-12-25"), 2); // today empty → from yesterday
  state.days["2026-12-25"] = done;
  assert.equal(streakFor(state, "2026-12-25"), 3);
  assert.equal(streakFor(state, "2026-12-28"), 0); // gap breaks it
  assert.equal(streakFor(defaultState(), "2026-12-25"), 0);
});

test("dashboard plans show only on their day (sample data)", () => {
  const state = defaultState();
  state.plans.push(
    { id: "today", title: "Amma's birthday", date: "2026-12-25", note: "Flowers", done: false },
    { id: "tomorrow", title: "Trip", date: "2026-12-26", note: "", done: false },
    { id: "yesterday", title: "Old plan", date: "2026-12-24", note: "", done: false },
    { id: "done-today", title: "Already done", date: "2026-12-25", note: "", done: true },
    { id: "someday", title: "Someday", date: "", note: "", done: false },
  );
  assert.deepEqual(plansForDay(state, "2026-12-25").map((p) => p.id), ["today"]);
  assert.deepEqual(plansForDay(state, "2026-12-26").map((p) => p.id), ["tomorrow"]);
  assert.deepEqual(plansForDay(state, "2026-12-27"), []);
});

test("quick tasks: old data without the field loads empty, new tasks round-trip", () => {
  const old = defaultState();
  delete old.quickTasks; // data saved before quick to-do existed
  const migrated = validateAndMigrate(old);
  assert.equal(migrated.ok, true);
  assert.deepEqual(migrated.state.quickTasks, []);

  const state = defaultState();
  state.quickTasks.push(
    { id: "q1", title: "Call the plumber", done: false },
    { id: "q2", title: "Buy batteries", done: true },
  );
  const r = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.quickTasks, state.quickTasks);

  const junk = validateAndMigrate({ ...state, quickTasks: [{ id: "x" }, null, { id: "q3", title: "Real", done: "yes" }] });
  assert.equal(junk.ok, true);
  assert.deepEqual(junk.state.quickTasks, [{ id: "q3", title: "Real", done: false }]);
});
