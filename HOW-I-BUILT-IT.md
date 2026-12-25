# Cozy Planner — Full Plan & How I Built It

A complete document: what the reference actually showed, the plan we made,
every decision and why, how the code is organised, how each feature works,
how to run/deploy/customise it, what its limits are, and how to grow it
into something shareable later.

- **Reference:** https://www.instagram.com/reel/DhTZ5Gayl9F/ (@codewithimrannn)
- **Owner:** Sugeesh — personal use first, sharing with others later
- **Publishing:** Vercel, done by Sugeesh
- **Data:** local-first (chosen 2026-12-25) — everything in the browser
- **Status:** v1 built and verified (`npm run build` passes, app serves)

---

## Part 1 — Reading the reference (before planning anything)

I didn't plan from the caption alone. Steps taken:

1. Fetched the exact reel through the Instagram connector
   (`instagram-cli post --url …`) to get the caption, creator and date.
2. Ran `media-understanding` on it to get the stored scene-by-scene
   description and on-screen text.
3. Downloaded the reel thumbnail and looked at it, which confirmed the
   evening-reflection screen in detail (3 good things, "On your mind"
   journal, "Saves as you type", mood calendar for December 2026).

### What the reel actually shows (this became the spec)

Core idea: **"my planner changes with my day"** — theme, greeting and
focus change with the time of day; checking things off feels like
tending a garden, not filling a form. The demo user is "Maya",
Friday 19 December.

| Moment in reel | Feature it proves |
|---|---|
| 8:10am, meadow/lake scene, "watering my garden" | Morning theme; habits (Skincare AM, Vitamins) earn XP and grow flowers |
| Midday check-in | Mood ("Great") + energy tracking |
| 1:30pm, underwater scene, "every sip → one tap", 5 of 8 glasses | Water tracking with glass-fill animation |
| 6:40pm, badminton logged, koi pond | Activity logging; theme shifts with the day |
| Laptop at night, "planning 2027, softly", Solo trip to Lisbon, "6 active, 0 achieved" | Long-term goals with milestones + calendar/week view |
| 11:10pm, night sky + aurora, "how are you, really?" | Evening reflection: 3 good things, journal, mood calendar |
| Sleep 5h 30m, breathing exercise | Sleep tracking + breathing |
| "pick your vibe": Meadow, Coral reef, Night sky, Koi pond, Christmas village | 5 selectable themes |
| Level-up to "Wildwood"; "all 10 tasks done" | XP + named levels; an earned all-done state |
| Caption: "habits, water, sleep, books, goals, money and my week, all in one cozy place with 5 themes" | Books + money sections exist too |

**Not in the reel** (so these were our choices, not spec): accounts,
notifications, sharing, exact XP values, the exact habit list, data sync.

---

## Part 2 — The plan we agreed

### The one architecture decision: where does data live?

| | A. Local-first ✅ chosen | B. Cloud sync (Supabase) |
|---|---|---|
| Storage | Browser `localStorage` | Postgres + magic-link login |
| Login | None | Just you, via email link |
| Privacy on a public Vercel URL | Visitors see an empty planner; your data never leaves your device | Data protected by auth + row-level security |
| Phone ↔ laptop sync | ❌ (export/import backup instead) | ✅ |
| Sharing later | Needs the storage swap (planned for) | Already multi-user ready |
| Build speed | Fastest — pretty things first | Auth + DB setup before anything pretty |

**Decision:** A for v1, with all data access hidden behind one small
module (`src/lib/store.ts`) so A → B later is a swap, not a rewrite.

### Stack

- **Next.js 15 (App Router) + TypeScript** — first-class on Vercel,
  zero-config deploy, static output (the whole app prerenders; there is
  no server work at all in v1).
- **React 19** — UI.
- **Framer Motion** — theme crossfades, flower growth, breathing circle.
  This is where the "cozy" feel lives.
- **Hand-written CSS with variables** instead of Tailwind (a deliberate
  deviation from the first draft of the plan): with only 5 themes, CSS
  variables keyed by `[data-theme="…"]` are simpler to reason about and
  recolour everything — cards, nav, buttons — in one place.
- **Layered SVG scenes**, drawn from scratch in the same spirit as the
  reel (original artwork, not copied frames). The artwork is honestly
  the hardest part of this kind of build, not the code.
- **PWA manifest + icon** so it installs on the iPhone home screen and
  opens full-screen.

### Screens

Mobile-first, four tabs in a floating bottom nav:

1. **Today** — greeting + illustrated scene, level/XP/streak pills,
   garden + habits, water, mood + energy + sleep, evening reflection,
   breathing exercise.
2. **Week** — Mon–Sun strip (mood face + habits bar per day, tap to open
   that day) and the month mood calendar.
3. **Life** — 2027 goals with milestones, books, money.
4. **Vibe** — pick your vibe (auto-by-time or pinned), time-of-day
   preview, habit editor, name, water goal, export/import/reset.

### Build phases (as planned, all done in v1 except living with it)

0. Decisions → 1. Skeleton that deploys → 2. Look & feel (5 scenes) →
3. Today works with persistence (the MVP) → 4. Week + mood calendar →
5. Life (goals/books/money) → 6. Polish (breathing, PWA, backup) →
7. **Live with it for a week** ← you are here. Fix only real friction,
then decide about sharing.

---

## Part 3 — How I built it, file by file

```
cozy-planner-webapp/
├── PLAN.md                  the original plan (before building)
├── HOW-I-BUILT-IT.md        this document
├── README.md                run + deploy instructions
├── package.json             next, react, framer-motion (+ TS types)
├── next.config.mjs          empty — defaults are right for Vercel
├── tsconfig.json            strict TS, @/* → src/*
├── public/
│   ├── manifest.webmanifest PWA: name, standalone display, theme colour
│   └── icon.svg             flower-under-moon app icon
└── src/
    ├── lib/store.ts         data model + storage + XP/levels + themes
    ├── components/Scene.tsx the 5 SVG theme scenes
    └── app/
        ├── layout.tsx       metadata, viewport, PWA/apple-web-app tags
        ├── globals.css      design system; themes = CSS variables
        └── page.tsx         the whole app UI (Today/Week/Life/Vibe)
```

### `src/lib/store.ts` — the heart

Everything about data lives here and nowhere else:

- **Types:** `PlannerState { version, settings, habits, days, goals,
  books, money }`. Days are a record keyed by `yyyy-mm-dd`; each
  `DayEntry` holds mood, energy, water, sleepMinutes, goodThings[3],
  journal and doneHabits (habit ids). XP is *derived* from doneHabits —
  no separate ledger to keep in sync.
- **`load()` / `save()`** — the only two functions that touch
  `localStorage` (key: `cozy-planner-v1`). `load()` merges saved data
  over defaults so adding new fields in future never crashes old saves;
  corrupt/missing data falls back to a fresh planner. `save()` fails
  silently (private mode / full storage) so the UI never breaks.
  **This pair of functions is the entire local-first bet:** to add
  Supabase later, reimplement these two against an API and keep the
  `PlannerState` shape — the UI doesn't change.
- **Day boundary at 4am** (`plannerDate()` subtracts 4 hours): a
  journal entry at 1am still belongs to "today". Night-owl friendly.
- **Levels:** Seedling 0 → Sprout 100 → Meadow 300 → Grove 700 →
  **Wildwood 1500** (from the reel) → Elderwood 3000.
- **Themes by hour** (`themeForHour`): 05–11 Meadow, 11–16 Coral reef,
  16–20 Koi pond, 20–05 Night sky. Christmas village is manual-only
  (pin it in Vibe). Greetings follow a similar curve.

### `src/components/Scene.tsx` — the artwork

One wide SVG banner per theme, crossfaded with Framer Motion
(`AnimatePresence` + opacity/scale) whenever the theme changes:

- **Meadow** — gradient sky, sun with halo, clouds, two green hills, a
  pond glint, stemmed flowers.
- **Coral reef** — deep-sea gradient, light rays, bubble rings, sandy
  floor, branching coral, two fish.
- **Koi pond** — sunset-over-water gradient, low sun, ripple ellipses,
  lily pads with notches, orange + white koi, lotus dots.
- **Night sky** — aurora ribbons, 60 deterministic stars, crescent moon
  (two overlapping circles), layered hills, pine silhouettes.
- **Christmas village** — snowy hills, three lit houses, decorated
  pines, falling snow, a string of coloured fairy lights.

### `src/app/globals.css` — design system

- Each theme is **only a set of CSS variables** (`--bg`, `--card`,
  `--ink`, `--muted`, `--accent`, `--accent-soft`, `--line`,
  `--hero-ink`, `--chip`) under `[data-theme="…"]`. Components use
  variables exclusively, so a theme switch recolours the whole app and
  transitions smoothly (`transition: background .8s`).
- Serif display font (Iowan/Palatino/Georgia stack) for greetings and
  headings; system sans for body — no webfont downloads, instant load.
- Glass cards (`backdrop-filter: blur`), 22px radii, floating pill nav
  with safe-area padding for iPhone.

### `src/app/page.tsx` — the app

- **State:** one `PlannerState` in `useState`, loaded once on mount
  (localStorage doesn't exist during prerender), saved on every change
  via `useEffect`. That save-on-change is what makes the journal
  "save as you type" — every keystroke persists.
- **Updates:** a `patch(fn)` helper deep-clones state
  (`structuredClone`), mutates the clone, sets it. Simple and safe at
  this scale; no reducer boilerplate.
- **Clock:** re-renders every minute so greeting/theme roll over on
  their own; the Vibe tab's **time-of-day preview** (8:10am / 1:30pm /
  6:40pm / 11:10pm — the reel's exact moments) overrides the hour so
  you can see every theme on demand.
- **Today:** hero (scene + greeting + level/XP/streak/done pills + XP
  progress bar) → garden row (🌱 seeds bloom into 🌷🌼🌸… with a spring
  pop as habits complete) → habit checklist → water glasses (tap to
  fill to that glass, tap again to undo one; animated fill) →
  mood faces + energy dots + sleep ±30m stepper → reflection
  (3 good things + journal) → breathing (4-4-4-4 box breathing,
  circle scales over 4s per phase).
- **Week:** Monday-first strip; each cell shows mood + completion bar;
  tapping opens that day in Today with a "Back to today" banner, so
  past days are fully editable. Mood calendar below, Monday-first,
  matching the reel.
- **Life:** goals with checkable milestones (Enter to add), books with
  want → reading → finished tag cycling, money in/out/save with ₹
  totals (kept deliberately light — a nudge, not accounting).
- **Vibe:** auto/pinned theme toggle, theme swatch cards, preview hour,
  habit rename/delete/add, your name, water goal, and **Your data**:
  export backup (JSON download), import backup (file picker, validated),
  start fresh (with confirm).
- **Streak** counts consecutive days with ≥1 habit done, ending today
  or yesterday (so an unfinished today doesn't break it at breakfast).

### Defaults shipped

Name "Sugeesh", water goal 8, auto theme, and six starter habits
(Morning light, Move/walk, Deep work block, Read a few pages,
Tidy one small thing, No phone before bed) — all editable in Vibe.
Goals/books/money start empty; nothing fake is pre-filled.

---

## Part 4 — Verification (what I actually checked)

- `npm install` — clean (Next 15.5, React 19, Framer Motion 11).
- `npm run build` — **passes**: TypeScript strict check clean, `/`
  prerenders as static content, ~149 kB first load.
- `npm run start` + `curl` — homepage **HTTP 200** with the app shell,
  PWA manifest **HTTP 200**.
- Not verified: real-device feel on your iPhone, and living with it for
  a week (Phase 7). That's yours — tell me what annoys you and we fix
  exactly that.

---

## Part 5 — Run it, publish it, customise it

### Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

### Publish on Vercel (you do this part)

1. Push this folder to a GitHub repo.
2. [vercel.com/new](https://vercel.com/new) → import the repo.
3. Preset auto-detects **Next.js**; no env vars, no settings to change.
4. **Deploy.** Every future `git push` redeploys automatically.
5. iPhone: open the URL in Safari → Share → **Add to Home Screen**.

### Customise without touching much code

| Want to change… | Where |
|---|---|
| Your habits, name, water goal, theme | In the app: **Vibe** tab |
| Starter habits for a fresh install | `defaultState()` in `src/lib/store.ts` |
| Level names / XP thresholds | `LEVELS` in `src/lib/store.ts` |
| Which theme at which hour | `themeForHour()` in `src/lib/store.ts` |
| Theme colours | `[data-theme="…"]` blocks in `src/app/globals.css` |
| Scene artwork | `src/components/Scene.tsx` (one block per theme) |
| Day rollover hour (now 4am) | `plannerDate()` in `src/lib/store.ts` |
| Add a 6th theme | New `ThemeId` + `THEMES` entry + CSS variables + a `Scene` block + a swatch colour in `page.tsx` |

---

## Part 6 — Limits of v1 (honest list)

- **No sync.** Phone and laptop each have their own data. Move it with
  Export → Import. Clearing browser data erases it — export a backup
  now and then.
- **No notifications/reminders** (a PWA on iOS can do some of this
  later, with a service worker + push setup).
- **Artwork is stylised SVG**, not the reel's painterly illustrations.
  It captures the mood; richer art (generated images per theme as
  backgrounds) is the single biggest visual upgrade available.
- **Money/books are intentionally minimal** — no charts, budgets or
  reading progress %.
- One user, one planner, no accounts — by design, for now.

## Part 7 — Later: sharing with others

When you decide to share, in order:

1. **Storage swap:** Supabase project; tables mirroring `PlannerState`
   (profiles, habits, days, goals, books, money) with `user_id` on
   every row and row-level security so users only see their own data.
   Reimplement `load()`/`save()` (or move to per-entity queries) —
   UI components stay as they are.
2. **Auth:** Supabase magic-link email login; gate the app behind it.
3. **Onboarding:** name → pick 6 habits → pick a vibe (the Vibe tab
   already contains all three controls; reuse them).
4. **Import path:** let new users (and you) import a local-first backup
   JSON into their account — the format already exists.
5. **Trust basics:** privacy policy, data export/delete in settings,
   then a landing page. Only then think about charging for it.

Nothing in v1 blocks any of this: no hardcoded single-user assumptions
in the UI (name/habits/themes all come from settings), and the data
shape is already per-user-shaped.

---

## Acceptance checklist (mirror the reel's day)

- [ ] 8:10am (or Vibe → preview) — meadow scene, "Good morning",
      ticking habits grows flowers + XP
- [ ] 1:30pm preview — coral reef, one tap fills a glass with animation
- [ ] Mood + energy check-in takes under 5 seconds
- [ ] 6:40pm preview — koi pond, theme has shifted with the day
- [ ] 11:10pm preview — night sky, "how are you, really?", journal
      saves as you type, sleep + breathing there, all-done state earned
- [ ] Pick your vibe switches all 5 themes instantly; reload keeps
      everything; installed on iPhone home screen it opens full-screen
- [ ] Export a backup, import it in another browser, data intact
