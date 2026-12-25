# Cozy Planner 🌷

*My planner changes with my day.*

A personal, local-first cozy life planner inspired by
[@codewithimrannn's reel](https://www.instagram.com/reel/DhTZ5Gayl9F/).
Habits, water, sleep, mood, books, goals, money and your week — in one
cozy place, with 5 themes that follow your day.

**Local-first:** all data lives in your browser's `localStorage`.
No account, no server, nothing is sent anywhere. Use
**Vibe → Your data → Export backup** to move it between devices.

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

## Publish on Vercel (yourself, ~2 minutes)

1. Push this folder to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. Framework preset: **Next.js** (auto-detected). No environment
   variables, no settings to change.
4. Click **Deploy**. Done — every future `git push` redeploys.

On your iPhone, open the Vercel URL in Safari → Share →
**Add to Home Screen** to install it like an app.

## How it's built

See [`HOW-I-BUILT-IT.md`](./HOW-I-BUILT-IT.md) for the full plan and a
complete walkthrough of the build, and [`PLAN.md`](./PLAN.md) for the
original plan.

- `src/lib/store.ts` — data model + the only file that touches storage
- `src/components/Scene.tsx` — the 5 illustrated theme scenes (SVG)
- `src/app/page.tsx` — Today / Week / Life / Vibe screens
- `src/app/globals.css` — design system; themes are CSS variables
