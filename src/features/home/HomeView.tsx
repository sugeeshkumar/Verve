"use client";

// Home — compact scrolling overview (Phase 1 foundation; the immersive
// storytelling pass is Phase 2). Every widget reads real user data and
// links to its deeper section.

import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import Scene from "@/components/Scene";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Card, MOODS, Pill, ProgressBar, Reveal, fmtDate,
} from "@/components/ui/primitives";
import {
  addDays, doneCount, emptyDay, greetingForHour, levelFor, streakFor, totalXp,
} from "@/lib/store";

export default function HomeView() {
  const { state, todayKey, hour, theme } = usePlanner();
  const day = state.days[todayKey] ?? emptyDay();
  const done = doneCount(state, day);
  const xp = totalXp(state);
  const level = levelFor(xp);
  const streak = streakFor(state, todayKey);

  const monday = (() => {
    const d = new Date(todayKey + "T12:00:00");
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  })();
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekDone = weekKeys.reduce(
    (sum, k) => sum + (state.days[k] ? doneCount(state, state.days[k]) : 0), 0
  );
  const weekPossible = state.habits.length * 7;

  const latestJournal = Object.entries(state.days)
    .filter(([, d]) => d.journal.trim())
    .sort(([a], [b]) => b.localeCompare(a))[0];

  return (
    <>
      <header className="hero">
        <AnimatePresence mode="wait">
          <Scene key={theme} theme={theme} />
        </AnimatePresence>
        <div className="hero-text">
          <div className="date">{fmtDate(todayKey)}</div>
          <h1>{greetingForHour(hour)}, {state.settings.name}</h1>
          <div className="sub">
            {day.focus?.trim()
              ? `Today's focus: ${day.focus}`
              : "Grow at your own pace 🌿"}
          </div>
          <div className="hero-meta">
            <Pill>🌿 {level.current.name} · {xp} XP</Pill>
            <Pill>🔥 {streak} day streak</Pill>
            <Pill>✅ {done}/{state.habits.length} habits</Pill>
          </div>
          <ProgressBar value={level.progress} label="Progress to next level" />
        </div>
      </header>

      <div className="grid3">
        <Reveal>
          <Link href="/today" className="card widget">
            <div className="widget-label">Today's garden</div>
            <div className="widget-big">{done} <span style={{ fontSize: 17, color: "var(--muted)" }}>/ {state.habits.length} habits</span></div>
            <div style={{ marginTop: 10 }}>
              <ProgressBar
                value={state.habits.length ? done / state.habits.length : 0}
                label="Habits completed today"
              />
            </div>
            <div className="widget-sub">
              {done === state.habits.length && done > 0
                ? "Every star is shining ✨"
                : "Tap to tend today's habits"}
            </div>
          </Link>
        </Reveal>
        <Reveal>
          <Link href="/today" className="card widget">
            <div className="widget-label">Water</div>
            <div className="widget-big">{day.water} <span style={{ fontSize: 17, color: "var(--muted)" }}>/ {state.settings.waterGoal} glasses</span></div>
            <div style={{ marginTop: 10 }}>
              <ProgressBar value={day.water / state.settings.waterGoal} label="Water progress" />
            </div>
            <div className="widget-sub">Every sip counts 💧</div>
          </Link>
        </Reveal>
        <Reveal>
          <Link href="/today" className="card widget">
            <div className="widget-label">Mood & energy</div>
            <div className="widget-big">
              {day.mood ? MOODS[day.mood - 1] : "—"}
              <span style={{ fontSize: 17, color: "var(--muted)" }}>
                {day.energy ? `  energy ${day.energy}/5` : "  not checked in yet"}
              </span>
            </div>
            <div className="widget-sub">
              {day.sleepMinutes
                ? `Slept ${Math.floor(day.sleepMinutes / 60)}h ${day.sleepMinutes % 60 ? `${day.sleepMinutes % 60}m` : ""} last night`
                : "Tap for a five-second check-in"}
            </div>
          </Link>
        </Reveal>
      </div>

      <div className="grid2">
        <Reveal>
          <Link href="/week" className="card widget">
            <div className="widget-label">This week</div>
            <div className="widget-big">
              {weekPossible ? Math.round((weekDone / weekPossible) * 100) : 0}%
              <span style={{ fontSize: 17, color: "var(--muted)" }}> of habits tended</span>
            </div>
            <div style={{ marginTop: 10 }}>
              <ProgressBar
                value={weekPossible ? weekDone / weekPossible : 0}
                label="Weekly habit progress"
              />
            </div>
            <div className="widget-sub">{weekDone} of {weekPossible} across the week</div>
          </Link>
        </Reveal>
        <Reveal>
          <Link href="/journal" className="card widget">
            <div className="widget-label">From your journal</div>
            {latestJournal ? (
              <>
                <p style={{
                  fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 17.5,
                  lineHeight: 1.55, display: "-webkit-box", WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical", overflow: "hidden",
                }}>
                  “{latestJournal[1].journal.trim()}”
                </p>
                <div className="widget-sub">{fmtDate(latestJournal[0])}</div>
              </>
            ) : (
              <>
                <div className="widget-big">A blank page 🪶</div>
                <div className="widget-sub">Your first reflection will live here</div>
              </>
            )}
          </Link>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <div className="widget-label">Continue growing</div>
          <div className="row" style={{ flexWrap: "wrap", marginTop: 6 }}>
            <Link className="btn ghost" href="/growth">🌿 Goals & books</Link>
            <Link className="btn ghost" href="/life">🪙 Life & money</Link>
            <Link className="btn ghost" href="/week">🗓 Your week</Link>
            <Link className="btn ghost" href="/settings">🎨 Pick your vibe</Link>
          </div>
        </Card>
      </Reveal>
    </>
  );
}
