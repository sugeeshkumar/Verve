import test from "node:test";
import assert from "node:assert/strict";
import { pagesThisWeek, readingStreak, jarPct, letterSealed, yearColourDays, parseQuickCapture } from "../src/lib/bloom.ts";
import { validateAndMigrate, defaultState } from "../src/lib/store.ts";

test("reading journal week pages + streak hand-checked", () => {
  const j = [
    { id:"1", bookId:"b", date:"2026-12-28", pages:10, minutes:20, note:"" },
    { id:"2", bookId:"b", date:"2026-12-29", pages:15, minutes:25, note:"" },
    { id:"3", bookId:"b", date:"2026-12-20", pages:99, minutes:1, note:"" },
  ];
  assert.equal(pagesThisWeek(j, "2026-12-31"), 25); // Mon 28..Sun
  assert.equal(readingStreak(j, "2026-12-29"), 2);
  assert.equal(readingStreak(j, "2026-12-30"), 2); // yesterday grace
  assert.equal(readingStreak(j, "2027-01-05"), 0);
});
test("jars, letters, year colour", () => {
  assert.equal(jarPct(4500, 12000), 38);
  assert.equal(jarPct(99999, 100), 100);
  assert.equal(letterSealed("2027-01-01", "2026-12-31"), true);
  assert.equal(letterSealed("2026-12-31", "2026-12-31"), false);
  const days = yearColourDays({ "2027-01-01": { mood: 5 } }, 2027);
  assert.equal(days.length, 365); assert.equal(days[0].mood, 5);
});
test("quick capture parses phrase", () => {
  assert.deepEqual(parseQuickCapture("Coffee with Mia tomorrow 5pm", "2026-12-31"),
    { title: "Coffee with Mia", date: "2027-01-01", startMin: 1020 });
  assert.deepEqual(parseQuickCapture("Dentist today at 9:30am", "2026-12-31"),
    { title: "Dentist", date: "2026-12-31", startMin: 570 });
  assert.equal(parseQuickCapture("  ", "2026-12-31"), null);
});
test("old backup loads empty bloom; junk sanitised; round-trip", () => {
  const old = defaultState(); delete old.bloom;
  const r1 = validateAndMigrate(old);
  assert.equal(r1.ok, true); assert.deepEqual(r1.state.bloom.happiness, []);
  const s = defaultState();
  s.bloom.happiness.push({ id:"h", date:"2026-12-31", text:"  good day " });
  s.bloom.letters.push({ id:"l", createdAt:"2026-12-31", openDate:"2027-12-31", title:"T", body:"hi" });
  s.bloom.savingsJars.push({ id:"j", name:"Trip", target:12000, saved:4500, icon:"🫙" });
  s.bloom.readingJournal.push({ id:"r", bookId:"b", date:"2026-12-31", pages:12, minutes:20, note:"n" });
  s.bloom.happiness.push({ id:"bad", date:"nope", text:"x" });
  const r2 = validateAndMigrate(JSON.parse(JSON.stringify(s)));
  assert.equal(r2.ok, true);
  assert.equal(r2.state.bloom.happiness.length, 1);
  assert.equal(r2.state.bloom.happiness[0].text, "good day");
  assert.equal(r2.state.bloom.savingsJars[0].saved, 4500);
  assert.equal(r2.state.bloom.readingJournal[0].pages, 12);
});
test("bloom shell + gym untouched guards", async () => {
  const fs = await import("node:fs");
  const shell = fs.readFileSync("src/components/shell/AppShell.tsx", "utf8");
  assert.match(shell, /bloom-sidebar/); assert.match(shell, /Reading nook/);
  const gymCss = fs.readFileSync("src/features/gym/gym.css", "utf8");
  assert.match(gymCss, /#34d399/); // Matte Mint retained
  const home = fs.readFileSync("src/features/home/HomeView.tsx", "utf8");
  assert.match(home, /bloom-garden/); assert.match(home, /Quick capture/);
});
