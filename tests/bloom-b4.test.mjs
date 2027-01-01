import test from "node:test";
import assert from "node:assert/strict";
import { LANDSCAPES, PALETTES, goalGlow } from "../src/lib/bloom.ts";
import { validateAndMigrate, defaultState } from "../src/lib/store.ts";
import fs from "node:fs";
test("B4 glow/palettes/landscapes hand-checked", () => {
  assert.equal(goalGlow({ milestones: [{done:true},{done:true},{done:false},{done:false}] }), 50);
  assert.equal(goalGlow({ milestones: [] }), 0);
  assert.equal(goalGlow({ milestones: [{done:true}] }), 100);
  assert.ok(PALETTES.length >= 8 && LANDSCAPES.length >= 5);
});
test("B4 stickers/vision/palette sanitised, themes preserved", () => {
  const s = defaultState();
  s.bloom.stickers.push({ id:"s", date:"2027-01-02", emoji:"⭐", text:"Party" });
  s.bloom.vision.push({ id:"v", title:"Trip", emoji:"✈️", text:"", color:"#fff" });
  s.bloom.palette = "rose"; s.bloom.landscape = "aurora";
  const r = validateAndMigrate(s); assert.equal(r.ok, true);
  assert.equal(r.state.bloom.stickers[0].text, "Party");
  assert.equal(r.state.bloom.palette, "rose");
  assert.equal(r.state.settings.fixedTheme, "meadow");
});
test("B4 agenda stickers + tap-to-move + vision + lit goals wired", () => {
  const cal = fs.readFileSync("src/features/week/CalendarBoard.tsx", "utf8");
  for (const t of ["Place sticker", "Tap to move", "text/sticker", "addSticker"]) assert.ok(cal.includes(t), t);
  assert.ok(fs.readFileSync("src/features/life/BloomVision.tsx", "utf8").includes("Vision board"));
  assert.ok(fs.readFileSync("src/features/growth/GrowthView.tsx", "utf8").includes("Light-up goals"));
  assert.ok(fs.readFileSync("src/features/settings/SettingsView.tsx", "utf8").includes("Bloom palettes"));
});
