// Calendar phase: quick-add parsing, event validation, petals touch fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseQuickEvent, fmtTime, snap30, eventsForDay } from "../src/lib/calendar.ts";
import { defaultState, validateAndMigrate } from "../src/lib/store.ts";

// 2026-12-26 is a Saturday.
const TODAY = "2026-12-26";

test("quick-add parses weekday + time", () => {
  assert.deepEqual(parseQuickEvent("Dentist Tuesday 9am", TODAY),
    { title: "Dentist", date: "2026-12-29", startMin: 540, durationMin: 60 });
  assert.deepEqual(parseQuickEvent("Gym tomorrow 7:30am for 45 min", TODAY),
    { title: "Gym", date: "2026-12-27", startMin: 450, durationMin: 45 });
  assert.deepEqual(parseQuickEvent("Deep work today 2pm for 1.5 hours", TODAY),
    { title: "Deep work", date: TODAY, startMin: 840, durationMin: 90 });
  assert.equal(parseQuickEvent("Call mom 18:30", TODAY).startMin, 1110);
  assert.equal(parseQuickEvent("  ", TODAY), null);
});

test("fmtTime and snap30", () => {
  assert.equal(fmtTime(540), "9am");
  assert.equal(fmtTime(795), "1:15pm");
  assert.equal(fmtTime(0), "12am");
  assert.equal(snap30(547), 540);
  assert.equal(snap30(562), 570);
});

test("events validate additively; old data loads with []", () => {
  const old = defaultState();
  delete old.events;
  const r1 = validateAndMigrate(JSON.parse(JSON.stringify(old)));
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.state.events, []);

  const withEvents = defaultState();
  withEvents.events = [
    { id: "e1", title: "Gym", date: TODAY, startMin: 420, durationMin: 45, color: "sage" },
    { id: "e2", title: "Junk time", date: TODAY, startMin: 99999, durationMin: 1 },
    { id: "e3", title: "", date: TODAY, startMin: 60, durationMin: 60 },
  ];
  const r2 = validateAndMigrate(JSON.parse(JSON.stringify(withEvents)));
  assert.equal(r2.ok, true);
  assert.equal(r2.state.events.length, 2);
  assert.equal(r2.state.events[1].startMin, 1439);
  assert.equal(r2.state.events[1].durationMin, 15);
  assert.equal(eventsForDay(r2.state.events, TODAY)[0].id, "e1");
});

test("tap petals are mouse-only (no scroll-triggered petals on phone)", () => {
  const ambient = readFileSync(
    new URL("../src/components/shell/AmbientBackground.tsx", import.meta.url), "utf8");
  assert.match(ambient, /e\.pointerType !== "mouse"/);
});

test("calendar board is on the Week/Calendar page with drag + views", () => {
  const week = readFileSync(
    new URL("../src/features/week/WeekView.tsx", import.meta.url), "utf8");
  const board = readFileSync(
    new URL("../src/features/week/CalendarBoard.tsx", import.meta.url), "utf8");
  assert.match(week, /<CalendarBoard \/>/);
  assert.match(board, /"day" \| "week" \| "month"/);
  assert.match(board, /startDrag/);
  assert.match(board, /plansForDay/);
});

test("tap-to-add requires a clean tap, scroll never creates an event", () => {
  const board = readFileSync(
    new URL("../src/features/week/CalendarBoard.tsx", import.meta.url), "utf8");
  assert.match(board, /tapSlotUp/);
  assert.match(board, /> 10\) return/);
  assert.match(board, /onPointerCancel/);
  assert.doesNotMatch(board, /onPointerDown=\{\(e\) => tapSlot/);
});
