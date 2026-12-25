// Phase B — landscape lighting in all themes + Home widget board.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lightingForHour, LIGHTING } from "../src/lib/landscape.ts";

test("lighting follows sunrise, day, sunset, night", () => {
  assert.equal(lightingForHour(5), "sunrise");
  assert.equal(lightingForHour(7), "sunrise");
  assert.equal(lightingForHour(8), "day");
  assert.equal(lightingForHour(16), "day");
  assert.equal(lightingForHour(17), "sunset");
  assert.equal(lightingForHour(19), "sunset");
  assert.equal(lightingForHour(20), "night");
  assert.equal(lightingForHour(0), "night");
  assert.equal(lightingForHour(4), "night");
});

test("every lighting state has a palette; only night has stars", () => {
  for (const key of ["sunrise", "day", "sunset", "night"]) {
    assert.ok(LIGHTING[key].overlay.length === 3);
    assert.ok(LIGHTING[key].celestial.r > 0);
  }
  assert.equal(LIGHTING.night.stars, true);
  assert.equal(LIGHTING.day.stars, false);
});

test("pinned themes still change lighting (provider derives from hour)", () => {
  const provider = readFileSync(
    new URL("../src/components/planner/PlannerProvider.tsx", import.meta.url), "utf8");
  assert.match(provider, /lighting: lightingForHour\(hour\)/);
  const scene = readFileSync(new URL("../src/components/Scene.tsx", import.meta.url), "utf8");
  assert.match(scene, /lighting-overlay/);
});

test("Home is a widget board, not a landing page", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const home = readFileSync(new URL("../src/features/home/HomeView.tsx", import.meta.url), "utf8");
  assert.match(css, /\.board \{ display: grid; grid-template-columns: repeat\(12, minmax\(0, 1fr\)\);/);
  assert.match(css, /@media \(max-width: 900px\) \{[\s\S]*?\.board-cell\.span-8 \{ grid-column: span 12; \}/);
  assert.doesNotMatch(home, /scroll-cue|home-closing|rhythm-track/);
  assert.match(home, /className="board"/);
});
