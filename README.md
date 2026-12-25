# Verve 🌿

*Grow at your own pace.*

A peaceful botanical life planner that changes with your day — evolved from
the original Cozy Planner. Habits, water, sleep, mood, books, goals, money,
your week and your journal in one cozy place, with 5 themes that follow
your day (Meadow, Coral reef, Koi pond, Night sky, Christmas village).

**Local-first:** all data lives in your browser's `localStorage`
(key `cozy-planner-v1`, schema versioned with safe migrations).
No account, no server, nothing is sent anywhere. Use
**Settings → Your data → Export backup** to move it between devices.
Old Cozy Planner backups import cleanly.

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

## Test

```bash
npm test        # 22 tests: migration, persistence, dates, themes, XP
npm run build   # production build
```

## Publish on Vercel

Import the repo at [vercel.com/new](https://vercel.com/new) — preset
**Next.js**, no environment variables. On iPhone: Safari → Share →
**Add to Home Screen** to install it like an app.

> Note: localStorage is tied to the website address. A new domain starts
> with an empty planner — export/import a backup to move your data.

## How it's built

Stack: Next.js 16, React 19, TypeScript, Framer Motion, CSS-variable
design tokens, localStorage, PWA manifest.

- `src/lib/store.ts` — data model, validation, migrations, storage
- `src/components/planner/` — app-wide state provider
- `src/components/shell/` — Verve frame and navigation
- `src/components/ui/` — design-system primitives
- `src/components/Scene.tsx` — the 5 illustrated theme scenes (SVG)
- `src/features/` — Home, Today, Week, Growth, Life, Journal, Settings
- `src/app/` — routes (`/`, `/today`, `/week`, `/growth`, `/life`,
  `/journal`, `/settings`) and `globals.css` design tokens
- `tests/` — migration + store tests with a v1 backup fixture
- `docs/TESTING.md` — Phase 8 test report and manual checklist

History: [`HOW-I-BUILT-IT.md`](./HOW-I-BUILT-IT.md) and
[`PLAN.md`](./PLAN.md) document the original Cozy Planner build.
