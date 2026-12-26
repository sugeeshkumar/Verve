// Notebook phase: notes validate additively, journal day-notes preserved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultState, validateAndMigrate } from "../src/lib/store.ts";

test("notes: old data loads empty, notes round-trip, junk dropped", () => {
  const old = defaultState();
  delete old.notes;
  const r1 = validateAndMigrate(JSON.parse(JSON.stringify(old)));
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.state.notes, []);

  const s = defaultState();
  s.notes = [
    { id: "n1", title: "Content ideas", body: "Start writing…",
      createdAt: "2026-12-14T10:00:00.000Z", updatedAt: "2026-12-24T10:00:00.000Z",
      date: "2026-12-24" },
    { id: "n2", title: "", body: "body only", createdAt: "x", updatedAt: "y" },
    { id: "n3" },
  ];
  const r2 = validateAndMigrate(JSON.parse(JSON.stringify(s)));
  assert.equal(r2.ok, true);
  assert.equal(r2.state.notes.length, 2);
  assert.equal(r2.state.notes[0].date, "2026-12-24");
});

test("notebook replaces journal page; day notes edit the day record", () => {
  const page = readFileSync(new URL("../src/app/(hub)/journal/page.tsx", import.meta.url), "utf8");
  const view = readFileSync(
    new URL("../src/features/journal/NotebookView.tsx", import.meta.url), "utf8");
  const shell = readFileSync(
    new URL("../src/components/shell/AppShell.tsx", import.meta.url), "utf8");
  assert.match(page, /NotebookView/);
  assert.match(shell, /label: "Notebook"/);
  assert.match(view, /patchDay\(selectedItem\.date/);
  assert.match(view, /Search notes/);
  assert.match(view, /Make it a day note/);
});
