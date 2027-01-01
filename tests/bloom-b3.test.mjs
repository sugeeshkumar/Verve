import test from "node:test";
import assert from "node:assert/strict";
import { choreDue, daysUntil, medLow, medTakenToday, tripCountdown } from "../src/lib/bloom.ts";
import { validateAndMigrate, defaultState } from "../src/lib/store.ts";
import fs from "node:fs";

test("B3 med/trip/chore numbers hand-checked", () => {
  const log = [{ id: "1", medId: "m", date: "2027-01-01" }];
  assert.equal(medTakenToday(log, "m", "2027-01-01"), true);
  assert.equal(medTakenToday(log, "m", "2027-01-02"), false);
  assert.equal(medLow({ tabletsLeft: 3, perDose: 1 }), true);
  assert.equal(medLow({ tabletsLeft: 30, perDose: 1 }), false);
  assert.equal(daysUntil("2027-01-11", "2027-01-01"), 10);
  assert.equal(tripCountdown({ startDate: "2027-02-01" }, "2027-01-01"), 31);
  // 2027-01-01 is Friday (Mon=0 => 4)
  assert.equal(choreDue({ recurrence: "daily", weekday: 0, lastDone: "2026-12-31" }, "2027-01-01"), true);
  assert.equal(choreDue({ recurrence: "daily", weekday: 0, lastDone: "2027-01-01" }, "2027-01-01"), false);
  assert.equal(choreDue({ recurrence: "weekly", weekday: 4 }, "2027-01-01"), true);
  assert.equal(choreDue({ recurrence: "weekly", weekday: 0, lastDone: "2026-12-28" }, "2027-01-01"), false);
  assert.equal(choreDue({ recurrence: "weekly", weekday: 4, lastDone: "2026-12-25" }, "2027-01-01"), true);
});
test("B3 bloom slice sanitised + old backup empty", () => {
  const old = defaultState(); delete old.bloom;
  const r = validateAndMigrate(old); assert.equal(r.ok, true);
  assert.deepEqual(r.state.bloom.medications, []); assert.deepEqual(r.state.bloom.trips, []);
  const s = defaultState();
  s.bloom.medications.push({ id: "m", name: " Vit D ", time: "bad", tabletsLeft: -5, perDose: 0 });
  s.bloom.trips.push({ id: "t", destination: "Paris", startDate: "2027-03-01", endDate: "bad", packing: [{ id: "p", label: "Charger", done: true }] });
  s.bloom.chores.push({ id: "c", name: "Plants", recurrence: "weekly", weekday: 9 });
  const r2 = validateAndMigrate(s); assert.equal(r2.ok, true);
  assert.equal(r2.state.bloom.medications[0].time, "08:00");
  assert.equal(r2.state.bloom.medications[0].tabletsLeft, 0);
  assert.equal(r2.state.bloom.trips[0].endDate, "2027-03-01");
  assert.equal(r2.state.bloom.chores[0].weekday, 6);
});
test("B3 rooms wired, placeholders gone", () => {
  const rooms = fs.readFileSync("src/features/life/BloomRooms.tsx", "utf8");
  assert.ok(!rooms.includes("Coming in the next phase"));
  const life = fs.readFileSync("src/features/life/BloomLifeRooms.tsx", "utf8");
  for (const t of ["Did I take it", "Refill +30", "Pack with me", "One less chore"]) assert.ok(life.includes(t), t);
  const studio = fs.readFileSync("src/features/today/WellbeingStudio.tsx", "utf8");
  assert.ok(studio.includes("Wellbeing Studio") && studio.includes("Start focus"));
});
