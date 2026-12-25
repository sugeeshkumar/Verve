# Verve — Phase 8 test report

Date: 2026-12-25 · Branch: `feature/verve-redesign`

## Automated tests (`npm test`) — 22/22 passing

`tests/migration.test.mjs` (v1 fixture → v2):
- v1 backup migrates without losing content (journal, good things,
  goals/milestones, books, money); `previewHour` stripped from settings
- XP fallback for pre-v2 days; XP snapshot immutability
- Corrupt shapes rejected, not guessed
- v2 round-trip; Phase 4 skill icon/target round-trip

`tests/store.test.mjs`:
- Persistence: fresh load, save→load round-trip (incl. skills, plans,
  money categories), export JSON re-imports identically
- v1 in storage migrates + writes pre-migration backup
- Corrupt JSON / wrong shape → `corrupt` status, raw data preserved,
  storage untouched (never silently reset)
- Save failure reported; `clearAllData` removes state + backup
- Defensive validation drops junk fields, keeps good ones
- Dates: 4am planner rollover; addDays across month/year/leap
- Themes: hour boundaries for all auto themes; Christmas manual-only;
  greetings match the hour
- Levels cap at Elderwood; doneCount ignores deleted habits while
  totalXp honours history; streaks (today/yesterday/gap)

## Production build & smoke test

- `npm run build` clean on Next.js 16.5.3; all 7 routes static
  (`/`, `/today`, `/week`, `/growth`, `/life`, `/journal`, `/settings`)
- Live server smoke test: HTTP 200 on all routes +
  `/manifest.webmanifest` + `/icon.svg`

## Accessibility audit

- Every interactive element is a real `<button>`/`<input>`/`<select>`/
  `<textarea>`/link (no click handlers on divs/spans); 79 aria-labels
  across features/components; toggles use `aria-pressed`, progress bars
  expose `role="progressbar"` with values, nav uses `aria-current`,
  skip-to-content link, visible focus rings, `lang="en"`.
- Contrast (WCAG AA ≥ 4.5:1 for text): computed for all 5 themes.
  Meadow and Koi muted/accent/warm tokens were darkened in Phase 8 to
  pass AA (e.g. meadow muted 3.73 → 4.72, koi accent 3.35 → 4.59);
  ink and accent-ink pairings pass everywhere (4.6–14.7:1).
- `prefers-reduced-motion` honoured: page transitions, nav indicators,
  progress animation, ambient scene motion and micro-interactions all
  still themselves.

## Responsive audit

- Breakpoints at 860px (top nav ↔ bottom tab bar), 760px (grids stack),
  560px (padding, hero, rhythm, summary). No fixed widths that overflow
  a 360px phone; grids use `auto-fill/minmax` or stack; viewport-fit
  cover for notched phones; PWA manifest + Apple web-app metadata.

## Known limits (honest list)

- Visual feel on a real iPhone is unverified from the build machine —
  check the Vercel preview / `npm run dev` on device.
- No service worker: PWA installs and runs standalone, but needs a
  connection on first load of each deploy (data itself is local).
- Data is origin-bound by design (localStorage): new domain = empty
  planner until a backup is imported. Documented in Settings + README.
- No cloud sync/auth (explicitly out of scope for this redesign).

## Manual checklist (5 minutes, on your phone)

1. Open Home morning/afternoon/evening/night (or Settings → preview a
   time of day): scene, greeting and palette change; Christmas pins.
2. Tend a habit on Home and Today: flower blooms, XP pops, streak moves.
3. Water +1, mood, energy, sleep, three good things, journal — reload
   the page: everything is still there.
4. Week: previous/next week, consistency bars, mood trend.
5. Growth: add goal + milestone, book with rating/notes, log a study
   session, check achievements.
6. Life: add money with category, check monthly history; add a plan
   with a date, see the countdown.
7. Journal: write tonight's page, search it, filter by mood.
8. Settings: export a backup, import it back (preview shows counts),
   restore the safety copy. Toggle reduced-motion in OS settings and
   confirm the app goes still.

---

# Reference redesign (Phases A–F) — 2026-12-25/26

Recreating the reference planner experience (desktop board recording,
"my planner has a sunrise AND a sunset") in Verve's botanical identity.
Gap analysis: `~/workspace/goals/verve-personal-planner/files/verve-reference-gap-analysis.md`
(outside repo). One commit per phase on `feature/verve-redesign`:

- A `74bef28` Bookshelf — wooden Reading/To read/Finished shelves, stable
  auto-derived spines + manual colour, front-cover reading books,
  page-based progress (+5/+10/+25, finish estimate), full-width detail
  panel (fixes star overflow), Home mini shelf.
- B `7b6619b` Home widget board (12-col desktop, content-adaptive mobile,
  never forced two columns); sunrise/day/sunset/night lighting in all
  5 themes, pinned themes keep scene but change lighting.
- C `81028f4` Garden tree blooming with habits, illustrated water glass
  (beyond-goal allowed), habit tiles with XP + 7-day consistency,
  labelled mood faces + energy meter + 7-day strip. Shared Home/Today.
- D `3092a8d` Month heatmap + month navigation + monthly stats,
  38-week consistency grid, 14-night sleep history, habit x/7 + x/30,
  life-balance rings (7 areas, last 30 days, derived only).
- E `08b7d61` Coming-up strip, editable goal/milestone/plan text,
  milestone Add button, goal target dates, yearly plan repeats,
  botanical breathing petals with 1/3/5/10-min durations, journal dots.
- F sample-data sweep (26 books incl. long titles, 60 days history,
  yearly plans) round-trips unchanged; mobile layout guards asserted.

Data: every new field additive/optional (`spineColor`, `pages`,
`currentPage`, `finishedAt`, `targetDate`, `repeatYearly`); storage key
and v2 schema unchanged; old backups import; rating/mood/energy clamped.

Automated: 52/52 tests (`npm test`). Build clean; all 7 routes +
manifest HTTP 200 locally.

## On-phone checklist (Sugeesh, after deploy)

1. Home: landscape lighting matches time of day; greeting/pills readable.
2. Home board: garden tree blooms when a habit tile is ticked; water
   glass fills, +Pour works past goal; mood labels fit; coming-up strip.
3. Growth → Library: Silent patient on Reading shelf, Think straight
   spine on Finished with stars; tap each — detail panel full-width,
   stars inside the card; change a spine colour, reload, colour stays;
   add total pages to Silent patient, use +10 pages.
4. Settings: pin each theme, preview different hours — scene stays,
   lighting changes sunrise/day/sunset/night.
5. Week: month heatmap colours + mood faces; ← → months; 38-week grid
   scrolls sideways; sleep bars show.
6. Life: life-balance rings + %; edit a plan title; toggle 🔁 yearly
   on a birthday and check countdown.
7. Growth: edit goal title/milestone text; Add step button; set a
   target date, see days-to-go.
8. Today: breathing petals open/close; 1-min session stops itself.
9. Journal: "This month in ink" dots; tap a written day.
10. Data: export a backup, re-import it — everything identical.
