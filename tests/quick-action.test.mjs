// Home-screen widget quick actions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickAction } from "../src/lib/quickAction.ts";

test("parseQuickAction", () => {
  assert.deepEqual(parseQuickAction("water"), { type: "water", delta: 1 });
  assert.deepEqual(parseQuickAction("water-1"), { type: "water", delta: -1 });
  assert.deepEqual(parseQuickAction("mood-4"), { type: "mood", value: 4 });
  assert.deepEqual(parseQuickAction("energy-3"), { type: "energy", value: 3 });
  assert.deepEqual(parseQuickAction("habit"), { type: "habit" });
  assert.equal(parseQuickAction("mood-9"), null);
  assert.equal(parseQuickAction("delete-everything"), null);
  assert.equal(parseQuickAction(null), null);
});
