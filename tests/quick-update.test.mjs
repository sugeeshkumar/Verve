// Quick-update widget guards: mounted on Home, writes the day record.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("quick update widget is on Home with water/mood/energy/habits/next event", () => {
  const home = readFileSync(
    new URL("../src/features/home/HomeView.tsx", import.meta.url), "utf8");
  const widget = readFileSync(
    new URL("../src/features/home/QuickUpdate.tsx", import.meta.url), "utf8");
  assert.match(home, /<QuickUpdate \/>/);
  assert.match(widget, /d\.water \+= 1/);
  assert.match(widget, /d\.mood = i \+ 1/);
  assert.match(widget, /d\.energy = n/);
  assert.match(widget, /doneHabits/);
  assert.match(widget, /eventsForDay/);
});
