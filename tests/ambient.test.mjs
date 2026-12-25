// Whole-app ambient background guards: mounted once in AppShell (so it
// appears on every page), interactive (parallax + tap petals), inert to
// clicks, reduced-motion safe, themed for all five themes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const shell = read("../src/components/shell/AppShell.tsx");
const ambient = read("../src/components/shell/AmbientBackground.tsx");
const css = read("../src/app/globals.css");

test("ambient background mounts in AppShell, covering all pages", () => {
  assert.match(shell, /import AmbientBackground/);
  assert.match(shell, /<AmbientBackground \/>/);
});

test("tap petals + ripple, controls excluded", () => {
  assert.match(ambient, /pointerdown/);
  assert.match(ambient, /ambient-petal/);
  assert.match(ambient, /ambient-ripple/);
  assert.match(ambient, /closest\("button, a, input/);
});

test("pointer + scroll parallax, pauses when hidden", () => {
  assert.match(ambient, /pointermove/);
  assert.match(ambient, /scroll/);
  assert.match(ambient, /visibilitychange/);
  assert.match(ambient, /prefers-reduced-motion/);
});

test("ambient CSS is fixed, inert, themed, lighting-aware", () => {
  assert.match(css, /\.ambient \{ position: fixed;[^}]*pointer-events: none;/);
  assert.match(css, /\.ambient-fx \{ position: fixed;[^}]*pointer-events: none;/);
  for (const theme of ["coral", "koi", "night", "christmas"]) {
    assert.match(css, new RegExp(`\\.ambient\\[data-theme="${theme}"\\]`));
  }
  for (const lighting of ["sunrise", "sunset", "night"]) {
    assert.match(css, new RegExp(`data-lighting="${lighting}"`));
  }
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.ambient-mote/);
});
