// Phase A — reference bookshelf: stable spine derivation, page-based
// progress, additive book fields, import clamping. Existing books
// (Sugeesh's Silent patient / Think straight shape) must survive intact.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateAndMigrate, defaultState } from "../src/lib/store.ts";
import {
  SPINE_PALETTE, spineFor, bookProgressPct, pagesToGo, finishEstimate,
  finishedThisYear,
} from "../src/lib/books.ts";

const silentPatient = {
  id: "b1", title: "Silent patient", author: "", status: "reading",
  progress: 40, cover: "📗",
};
const thinkStraight = {
  id: "b2", title: "Think straight", author: "", status: "finished",
  progress: 100, rating: 5, cover: "📘",
};

test("spine derivation is stable for the same book", () => {
  assert.deepEqual(spineFor(silentPatient), spineFor({ ...silentPatient }));
  assert.deepEqual(spineFor(thinkStraight), spineFor({ ...thinkStraight }));
});

test("spines vary between books and stay in range", () => {
  const spines = Array.from({ length: 30 }, (_, i) =>
    spineFor({ id: `id${i}`, title: `Book number ${i}` }));
  for (const sp of spines) {
    assert.ok(sp.width >= 34 && sp.width <= 54, `width ${sp.width}`);
    assert.ok(sp.height >= 148 && sp.height <= 192, `height ${sp.height}`);
    assert.ok(SPINE_PALETTE.includes(sp.colour));
  }
  assert.ok(new Set(spines.map((s) => s.colour.id)).size > 3);
  assert.ok(new Set(spines.map((s) => s.height)).size > 3);
});

test("manual spine colour wins over the derived colour", () => {
  const sp = spineFor({ ...silentPatient, spineColor: "plum" });
  assert.equal(sp.colour.id, "plum");
  // unknown colour id falls back to derived, never crashes
  assert.ok(spineFor({ ...silentPatient, spineColor: "nope" }).colour);
});

test("page-based progress, pages to go and finish estimate", () => {
  const book = { status: "reading", pages: 416, currentPage: 268, progress: 0 };
  assert.equal(bookProgressPct(book), 64);
  assert.equal(pagesToGo(book), 148);
  const est = finishEstimate(book, 20, new Date(2026, 11, 16));
  assert.match(est, /December/);
  assert.equal(finishEstimate({ pages: 100, currentPage: 100 }), null);
  assert.equal(pagesToGo({ progress: 40 }), null);
});

test("existing %-only books keep their progress", () => {
  assert.equal(bookProgressPct(silentPatient), 40);
  assert.equal(bookProgressPct(thinkStraight), 100);
  assert.equal(bookProgressPct({ status: "want" }), 0);
});

test("old book data loads unchanged; new fields are additive", () => {
  const state = defaultState();
  state.books = [silentPatient, thinkStraight];
  const r = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.books, [silentPatient, thinkStraight]);

  state.books = [{
    ...silentPatient, spineColor: "teal", pages: 336, currentPage: 120,
  }, { ...thinkStraight, finishedAt: "2026-12-25" }];
  const r2 = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.state.books, state.books);
});

test("import clamps rating, mood and energy instead of crashing", () => {
  const state = defaultState();
  state.books = [{ ...thinkStraight, rating: 9 }];
  state.days["2026-12-25"] = {
    mood: 99, energy: -3, water: 0, sleepMinutes: null,
    goodThings: ["", "", ""], journal: "", doneHabits: [],
  };
  const r = validateAndMigrate(JSON.parse(JSON.stringify(state)));
  assert.equal(r.ok, true);
  assert.equal(r.state.books[0].rating, 5);
  assert.equal(r.state.days["2026-12-25"].mood, 5);
  assert.equal(r.state.days["2026-12-25"].energy, 1);
  // star rendering can never receive a negative repeat count
  assert.equal("☆".repeat(5 - r.state.books[0].rating), "");
});

test("finishedThisYear counts dated and undated finished books", () => {
  const year = new Date().getFullYear();
  const books = [
    thinkStraight, // undated → current year
    { ...thinkStraight, id: "b3", finishedAt: `${year}-06-01` },
    { ...thinkStraight, id: "b4", finishedAt: `${year - 1}-06-01` },
    silentPatient,
  ];
  assert.equal(finishedThisYear(books, year), 2);
});

test("bookshelf detail is full-width, never inside a grid column", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const shelf = readFileSync(
    new URL("../src/features/growth/Bookshelf.tsx", import.meta.url), "utf8");
  assert.match(css, /\.book-detail-panel \{[^}]*grid-template-columns: 168px minmax\(0, 1fr\)/);
  assert.match(css, /\.book-stars-row \{ flex-wrap: wrap;/);
  assert.match(css, /\.library-plank-row \{[^}]*flex-wrap: wrap;/);
  assert.match(shelf, /library-plank/);
  assert.doesNotMatch(shelf, /className="shelf"/);
});
