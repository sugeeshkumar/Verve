// Phase F — sample-data sweep: a rich, messy, real-looking planner
// (many books with long titles, 60 days of history, yearly plans,
// goals with target dates) must round-trip and drive every helper
// without crashing or producing out-of-range values.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addDays, defaultState, emptyDay, heatLevel, lifeBalance,
  nextPlanDate, plansForDay, totalXp, validateAndMigrate,
} from "../src/lib/store.ts";
import { bookProgressPct, spineFor } from "../src/lib/books.ts";

function sampleState() {
  const state = defaultState();
  state.books = [
    { id: "b1", title: "Silent patient", author: "Alex Michaelides", status: "reading", progress: 40, cover: "📗" },
    { id: "b2", title: "Think straight", author: "", status: "finished", progress: 100, rating: 5, cover: "📘" },
    ...Array.from({ length: 24 }, (_, i) => ({
      id: `bx${i}`,
      title: `A very long book title that would overflow a small card number ${i}`,
      author: `Author With A Long Name ${i}`,
      status: ["want", "reading", "finished"][i % 3],
      progress: (i * 17) % 101,
      rating: (i % 5) + 1,
      pages: 200 + i * 31,
      currentPage: (i * 53) % (200 + i * 31),
      ...(i % 4 === 0 ? { spineColor: "plum" } : {}),
      ...(i % 3 === 2 ? { finishedAt: "2026-11-02" } : {}),
    })),
  ];
  state.goals = [
    { id: "g1", title: "Dads phn", target: "", targetDate: "2027-01-31",
      milestones: [{ id: "m1", title: "Save ₹5,000", done: true }, { id: "m2", title: "Compare phones", done: false }] },
    { id: "g2", title: "Goal with no milestones and a very long title to wrap", target: "someday", milestones: [] },
  ];
  state.plans = [
    { id: "p1", title: "Amma's birthday", date: "2025-06-14", note: "", done: false, repeatYearly: true },
    { id: "p2", title: "Trip to the hills", date: "2027-02-10", note: "book train", done: false },
  ];
  state.quickTasks = [
    { id: "q1", title: "Call the plumber", done: false },
    { id: "q2", title: "Done thing", done: true },
  ];
  for (let i = 0; i < 60; i++) {
    const key = addDays("2026-12-25", -i);
    state.days[key] = {
      ...emptyDay(),
      mood: (i % 5) + 1, energy: ((i + 2) % 5) + 1,
      water: i % 11, sleepMinutes: 360 + (i % 5) * 45,
      journal: i % 3 === 0 ? `Day ${i} felt quietly good.` : "",
      doneHabits: state.habits.slice(0, i % (state.habits.length + 1)).map((h) => h.id),
    };
  }
  state.money = [
    { id: "mm1", date: "2026-12-01", label: "Salary", amount: 50000, type: "in" },
    { id: "mm2", date: "2026-12-05", label: "Groceries", amount: 3200, type: "out", category: "🍚 Food" },
    { id: "mm3", date: "2026-12-06", label: "Save", amount: 10000, type: "save" },
  ];
  state.skills = [{
    id: "sk1", name: "Piano", icon: "🎹", targetMinutes: 600,
    sessions: [{ id: "s1", date: "2026-12-24", minutes: 45, note: "scales" }],
  }];
  return state;
}

test("rich sample state round-trips through validation unchanged", () => {
  const state = sampleState();
  const r = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(r.state, state);
});

test("every helper copes with the sample data", () => {
  const state = sampleState();
  for (const book of state.books) {
    const spine = spineFor(book);
    assert.ok(spine.width >= 34 && spine.width <= 54);
    assert.ok(spine.height >= 148 && spine.height <= 192);
    const pct = bookProgressPct(book);
    assert.ok(pct >= 0 && pct <= 100);
  }
  for (const area of lifeBalance(state, "2026-12-25")) {
    assert.ok(area.value >= 0 && area.value <= 1, area.label);
  }
  assert.equal(plansForDay(state, "2026-06-14").length, 1);
  assert.equal(nextPlanDate(state.plans[0], "2026-12-25"), "2027-06-14");
  assert.ok(totalXp(state) > 0);
  for (let done = 0; done <= 6; done++) {
    assert.ok(heatLevel(done, 6) >= 0 && heatLevel(done, 6) <= 4);
  }
});

test("empty state is safe everywhere", () => {
  const state = defaultState();
  state.habits = [];
  assert.ok(lifeBalance(state, "2026-12-25").every((a) => a.value === 0));
  assert.equal(plansForDay(state, "2026-12-25").length, 0);
});

test("mobile layout guards for the new surfaces", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  // shelves wrap, never squeeze; detail panel stacks; tiles shrink safely
  assert.match(css, /\.library-plank-row \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*?\.book-detail-panel \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /\.habit-tiles \{[^}]*minmax\(min\(150px, 100%\), 1fr\)/);
  assert.match(css, /\.board-cell\.span-6\.pair \{ grid-column: span 6; \}/);
  assert.match(css, /@media \(max-width: 420px\) \{[\s\S]*?\.board-cell\.span-6\.pair \{ grid-column: span 12; \}/);
  assert.match(css, /\.consistency38 \{[^}]*overflow-x: auto;/);
});
