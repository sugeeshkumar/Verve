# Cozy Planner Web App — Build Plan

Reference: https://www.instagram.com/reel/DhTZ5Gayl9F/ (@codewithimrannn)
Owner: Sugeesh, personal use first. Sharing with others is a later decision.
Publishing: Vercel, done by Sugeesh.

## 1. What the reel actually shows (our spec)

Core idea: **"my planner changes with my day"** — the theme, greeting and
focus change with the time of day, and checking things off feels like
tending a garden, not filling a form.

Verified from the reel + caption:

- Time-aware home: "Good morning / afternoon / evening, Maya" + date,
  with a different illustrated scene per time/activity.
- 5 themes ("pick your vibe"): Meadow, Coral reef (underwater),
  Night sky, Koi pond, Christmas village.
- Habits/tasks for the day (10 tasks, "all done" state at night).
  Completing habits (e.g. Skincare AM, Vitamins) earns XP and grows
  flowers — "watering my garden".
- XP + levels (level-up shown to "Wildwood").
- Water: "every sip → one tap", 5 of 8 glasses, glass-filling animation.
- Mood + energy check-in during the day.
- Evening reflection: "how are you, really?" — 3 good things list,
  "On your mind" journal that saves as you type.
- Mood calendar: month view (December 2026) with a mood face per day.
- Sleep tracking (e.g. 5h 30m) and a breathing exercise at night.
- Long-term planning: "planning 2027, softly" — goals ("Where you're
  headed", 6 active / 0 achieved) with milestones (e.g. Solo trip to
  Lisbon), plus a week/calendar view.
- Caption adds: habits, water, sleep, books, goals, money and the week
  in one place.

Not verified / not in the reel: accounts, notifications, sharing,
exact XP values, exact habit list. Those are our choices, not spec.

## 2. Product decisions (make these first, 15 minutes)

1. Name + your name in the greeting (instead of "Maya").
2. Your real habit list (start with 6–10, editable in-app).
3. Themes: keep all 5, or swap Christmas village for something
   year-round (e.g. Monsoon / Rainy window, Desert dawn)?
4. Sync or not — the one decision that changes the architecture:
   - **A. Local-first (recommended for v1):** data lives in the browser
     (localStorage/IndexedDB). No login, fastest to build, and a public
     Vercel URL is still private in practice — visitors see an empty
     planner, your data never leaves your device. Downsides: no
     phone↔laptop sync, clearing browser data wipes it (mitigated by
     export/import backup, Phase 6).
   - **B. Cloud sync from day 1:** Supabase (Postgres + magic-link login
     for just you). Phone and laptop stay in sync like in the reel,
     and sharing later becomes easy. Cost: auth + database setup and
     more moving parts before you see anything pretty.
   - Either way, put all data access behind one small `store` module so
     A → B later is a swap, not a rewrite.

## 3. Tech stack (chosen for Vercel + feel)

- **Next.js (App Router) + TypeScript** — first-class on Vercel.
- **Tailwind CSS** — theme colours as CSS variables per vibe.
- **Framer Motion** — theme crossfades, flower growth, water fill,
  level-up, breathing circle. This is where the "cozy" feel lives.
- **Illustrated scenes as layered SVG/CSS** (gradients, hills, stars,
  koi, bubbles) — original artwork in the same spirit, not copied
  frames. Artwork is the hardest part of this build, not the code.
- **PWA** (manifest + icons) so it installs on your iPhone home screen
  and opens full-screen like the reel.
- Fonts: a soft serif for headings/greetings, clean sans for body.

## 4. Screens

Mobile-first, one scrolling **Today** page plus a small bottom nav:

1. **Today** — greeting + scene, habits with XP/garden, water,
   mood + energy, sleep, evening reflection (3 good things + journal).
2. **Week** — 7-day view, completion + mood at a glance, tap a day to
   view/edit it.
3. **Life** — 2027 goals with milestones, books (reading/want/finished),
   money (simple in/out or savings goals — keep it light).
4. **Mood calendar** — month grid of mood faces (can live inside Week).
5. **Settings / Pick your vibe** — theme choice (Auto-by-time or fixed),
   name, water goal, habit editor, export/import backup.

## 5. Data model

```
DayEntry   date, mood, energy, waterGlasses, sleepMinutes,
           goodThings[3], journal
Habit      id, name, icon, xp, active, sortOrder
HabitLog   date, habitId, done
Goal       id, title, targetDate, status, milestones[{title, done}]
Book       id, title, author, status, progress
MoneyEntry id, date, label, amount, type (in/out/save)
Settings   name, themeMode (auto|fixed), theme, waterGoal
XP/level   derived from HabitLogs (no separate ledger needed in v1)
```

Day boundary: a new day starts fresh (keep yesterday viewable in Week).
Decide the reset hour (midnight vs ~4–6am) — night-owl friendly is nicer.

## 6. Build phases (in order, each one shippable)

- **Phase 0 — Decisions** (Section 2). Nothing built yet.
- **Phase 1 — Skeleton + deploy first:** Next.js app, empty Today page,
  push to GitHub, deploy to Vercel, confirm the pipeline works before
  writing real features. Add a dev-only time override so you can preview
  morning/afternoon/evening/night themes on demand.
- **Phase 2 — Look & feel:** design system, glass cards, typography,
  all theme scenes, auto-by-time switching + manual "pick your vibe".
  Static data only. This phase decides whether it feels like the reel.
- **Phase 3 — Today works:** habits + XP + garden growth, water tap +
  fill animation, mood/energy, sleep, reflection with save-as-you-type.
  Persistence via the store module. Level names (…→ Wildwood) + level-up
  moment.
- **Phase 4 — History:** Week view, mood calendar, streaks, past-day
  editing.
- **Phase 5 — Life:** goals + milestones, books, money.
- **Phase 6 — Polish:** breathing exercise, PWA install, empty states,
  export/import JSON backup, animation pass, phone + laptop check.
- **Phase 7 — Live with it:** use it daily for a week, note friction,
  fix only what actually annoys you. Then decide about sharing.

Rough effort: Phases 1–3 are the real MVP (a planner you'd open daily).
Phases 4–6 make it match the full reel. Phase 5 (books/money) is the
easiest to cut or delay without hurting the core.

## 7. Later: sharing with others (not now, just don't block it)

- Add accounts (Supabase Auth), per-user data with row-level security,
  onboarding (name, habits, theme), privacy policy.
- If v1 was local-first, this is the moment to do the store swap to
  Supabase — planned for in Phase 3's design.
- Nothing in v1 should hardcode "Maya"-style single-user assumptions
  in the UI; your name/habits/themes all come from Settings.

## 8. Acceptance check (mirror the reel's day)

- 8:10am — morning scene, ticking Skincare/Vitamins grows flowers + XP.
- 1:30pm — underwater/coral scene, one tap adds a glass, fill animates.
- Midday — mood + energy check-in takes under 5 seconds.
- 6:40pm — activity logged, theme has shifted with the day.
- 11:10pm — night sky, "how are you, really?", journal saves as you
  type, sleep + breathing available, "all tasks done" state feels earned.
- Any time — "pick your vibe" switches all 5 themes instantly; reload
  keeps everything; works installed on iPhone and on laptop.
