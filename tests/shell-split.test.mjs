// Phase G0 shell split: hub pages live under (hub) with the unchanged
// AppShell; root layout is provider-only so mini-apps can bring their
// own shells. URLs must not change (route groups are not URL segments).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const exists = (p) => existsSync(new URL(p, import.meta.url));

test("hub routes moved under (hub), old locations gone", () => {
  for (const p of ["page.tsx", "today/page.tsx", "week/page.tsx", "growth/page.tsx",
                   "life/page.tsx", "journal/page.tsx", "settings/page.tsx"])
    assert.equal(exists(`../src/app/(hub)/${p}`), true, p);
  for (const p of ["page.tsx", "today/page.tsx", "week/page.tsx", "growth/page.tsx",
                   "life/page.tsx", "journal/page.tsx", "settings/page.tsx"])
    assert.equal(exists(`../src/app/${p}`), false, p);
});

test("root layout is provider-only; (hub) layout renders AppShell", () => {
  const root = read("../src/app/layout.tsx");
  assert.match(root, /PlannerProvider/);
  assert.doesNotMatch(root, /import AppShell/);
  const hub = read("../src/app/(hub)/layout.tsx");
  assert.match(hub, /AppShell/);
});

test("data-safety banners extracted and still rendered by AppShell", () => {
  const shell = read("../src/components/shell/AppShell.tsx");
  assert.match(shell, /DataSafetyBanners/);
  const banners = read("../src/components/shell/DataSafetyBanners.tsx");
  assert.match(banners, /loadStatus === "corrupt"/);
  assert.match(banners, /downloadCorruptRaw/);
});
