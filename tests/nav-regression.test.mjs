import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// Regression: Home -> Today client navigation crashed every time with
// GSAP "Maximum call stack size exceeded" in getTweens, because
// homeMotion created a gsap.context() INSIDE the gsap.matchMedia()
// context and mm.revert() recursed. Guard the pattern + boundary.
test("homeMotion does not nest gsap.context inside matchMedia", () => {
  const src = readFileSync("src/features/home/homeMotion.ts", "utf8");
  assert.ok(src.includes("gsap.matchMedia()"));
  assert.ok(!src.includes("gsap.context("),
    "nested gsap.context inside matchMedia recurses on revert");
});

test("route error boundary exists with chunk auto-reload guard", () => {
  assert.ok(existsSync("src/app/error.tsx"));
  const src = readFileSync("src/app/error.tsx", "utf8");
  assert.match(src, /ChunkLoadError/);
  assert.match(src, /sessionStorage/); // reload-once guard, no loop
});
