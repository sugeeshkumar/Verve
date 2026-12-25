// Migration tests — run with `npm test` (Node's built-in runner, no deps).
// Imports the TypeScript store directly via Node type-stripping.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateAndMigrate, totalXp } from "../src/lib/store.ts";

const v1 = JSON.parse(readFileSync(new URL("./fixtures/v1-backup.json", import.meta.url)));

test("v1 backup migrates to v2 without losing content", () => {
  const r = validateAndMigrate(structuredClone(v1));
  assert.equal(r.ok, true);
  assert.equal(r.migratedFrom, 1);
  assert.equal(r.state.version, 2);
  // content preserved
  assert.equal(r.state.days["2026-12-19"].journal, "We won a set! My legs are noodles.");
  assert.deepEqual(r.state.days["2026-12-19"].goodThings, ["morning light", "winning a set", "Jo"]);
  assert.equal(r.state.goals[0].milestones[0].done, true);
  assert.equal(r.state.books[0].status, "reading");
  assert.equal(r.state.money[0].amount, 450);
  assert.equal(r.state.settings.fixedTheme, "koi");
  // v2 additions default empty; dev-only previewHour stripped
  assert.deepEqual(r.state.skills, []);
  assert.deepEqual(r.state.plans, []);
  assert.equal("previewHour" in r.state.settings, false);
});

test("XP for pre-v2 days falls back, deleted habits count 10", () => {
  const r = validateAndMigrate(structuredClone(v1));
  assert.equal(totalXp(r.state), 10 + 20 + 10);
});

test("XP snapshot wins over current habit value (history immutable)", () => {
  const r = validateAndMigrate(structuredClone(v1));
  r.state.days["2026-12-19"].habitXp = { h1: 99 };
  r.state.habits[0].xp = 1;
  assert.equal(totalXp(r.state), 99 + 20 + 10);
});

test("corrupt shapes are rejected, not guessed", () => {
  assert.equal(validateAndMigrate(null).ok, false);
  assert.equal(validateAndMigrate({ version: 99 }).ok, false);
  assert.equal(validateAndMigrate({ version: 1, habits: "nope", days: {} }).ok, false);
  assert.equal(
    validateAndMigrate({ version: 1, habits: [], days: { "not-a-date": {} } }).ok,
    false
  );
});

test("v2 data round-trips unchanged in content", () => {
  const once = validateAndMigrate(structuredClone(v1));
  const twice = validateAndMigrate(structuredClone(once.state));
  assert.equal(twice.ok, true);
  assert.equal(twice.migratedFrom, 2);
  assert.deepEqual(twice.state, once.state);
});

test("Phase 4 skill icon/target survive validation; junk is dropped", () => {
  const r = validateAndMigrate(structuredClone(v1));
  r.state.skills.push({
    id: "sk1", name: "Piano", icon: "🎹", targetMinutes: 600,
    sessions: [{ id: "s1", date: "2026-12-25", minutes: 30, note: "scales" }],
  });
  const again = validateAndMigrate(structuredClone(r.state));
  assert.equal(again.ok, true);
  assert.equal(again.state.skills[0].icon, "🎹");
  assert.equal(again.state.skills[0].targetMinutes, 600);
  assert.equal(again.state.skills[0].sessions[0].minutes, 30);
});
