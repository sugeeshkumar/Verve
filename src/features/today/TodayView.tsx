"use client";

// Today — the detailed daily planner. Extracted from the v1 monolith in
// Phase 1 with behaviour preserved; XP now snapshots at completion time.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Scene from "@/components/Scene";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, EmptyState, MOODS, PageHeading, Pill, ProgressBar,
  Reveal, SectionHeading, fmtDate,
} from "@/components/ui/primitives";
import {
  addDays, doneCount, emptyDay, greetingForHour, levelFor, streakFor,
  totalXp, uid,
} from "@/lib/store";

const FLOWERS = ["🌷", "🌼", "🌸", "🌻", "🪻", "🌺", "🌹", "🪷", "🌾", "🍀"];

export default function TodayView() {
  const {
    state, patch, patchDay, selectedDate, setSelectedDate, todayKey, hour, theme, lighting,
  } = usePlanner();
  const [xpPop, setXpPop] = useState<{ id: string; xp: number; key: number } | null>(null);
  const [levelUp, setLevelUp] = useState<string | null>(null);
  const [newHabit, setNewHabit] = useState("");
  const [breathCycles, setBreathCycles] = useState(0);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const prevLevelRef = useRef<string | null>(null);
  const reduce = useReducedMotion();
  const [breathing, setBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState("breathe in");

  useEffect(() => {
    if (!breathing) return;
    const phases = ["breathe in", "hold", "breathe out", "rest"];
    let i = 0;
    setBreathPhase(phases[0]);
    const t = setInterval(() => {
      i = (i + 1) % 4;
      setBreathPhase(phases[i]);
      if (i === 0) setBreathCycles((c) => c + 1);
    }, 4000);
    return () => clearInterval(t);
  }, [breathing]);

  const day = state.days[selectedDate] ?? emptyDay();
  const isToday = selectedDate === todayKey;
  const done = doneCount(state, day);
  const allDone = state.habits.length > 0 && done >= state.habits.length;
  const xp = totalXp(state);
  const level = levelFor(xp);
  const streak = streakFor(state, todayKey);
  const dayXp = day.doneHabits.reduce(
    (sum, id) => sum + (day.habitXp?.[id] ?? state.habits.find((h) => h.id === id)?.xp ?? 10), 0
  );
  const completion = state.habits.length ? Math.round((done / state.habits.length) * 100) : 0;
  // Which part of the ritual is "now" (only meaningful on the real today)
  const phase = !isToday ? null
    : hour >= 5 && hour < 12 ? "morning"
    : hour >= 12 && hour < 17 ? "afternoon"
    : hour >= 17 && hour < 22 ? "evening" : "night";

  useEffect(() => {
    if (prevLevelRef.current && prevLevelRef.current !== level.current.name) {
      setLevelUp(level.current.name);
      const t = setTimeout(() => setLevelUp(null), 6000);
      prevLevelRef.current = level.current.name;
      return () => clearTimeout(t);
    }
    prevLevelRef.current = level.current.name;
  }, [level.current.name]);

  const toggleHabit = (id: string, habitXp: number) => {
    if (!day.doneHabits.includes(id)) {
      setXpPop({ id, xp: habitXp, key: Date.now() });
      setTimeout(() => setXpPop(null), 1400);
    }
    patchDay(selectedDate, (d) => {
      if (d.doneHabits.includes(id)) {
        d.doneHabits = d.doneHabits.filter((x) => x !== id);
        if (d.habitXp) delete d.habitXp[id];
      } else {
        d.doneHabits = [...d.doneHabits, id];
        d.habitXp = { ...(d.habitXp ?? {}), [id]: habitXp };
      }
    });
  };

  return (
    <>
      <header className="hero">
        <AnimatePresence mode="wait">
          <Scene key={`${theme}-${lighting}`} theme={theme} lighting={lighting} />
        </AnimatePresence>
        <div className="hero-text">
          <div className="date">{fmtDate(selectedDate)}</div>
          <h1>{greetingForHour(hour)}, {state.settings.name}</h1>
          <div className="sub">
            {allDone
              ? "Every star is shining. All done ✨"
              : done > 0
                ? "Your garden is growing 🌷"
                : "Grow at your own pace 🌿"}
          </div>
          <div className="hero-meta">
            <Pill>🌿 {level.current.name}</Pill>
            <Pill>⭐ {xp} XP</Pill>
            <Pill>🔥 {streak} day streak</Pill>
            <Pill>✅ {done}/{state.habits.length} today</Pill>
          </div>
          <ProgressBar value={level.progress} label="Progress to next level" />
          <div className="sub" style={{ fontSize: 13.5, marginTop: 7 }}>
            {level.next
              ? `${level.next.xp - xp} XP to ${level.next.name}`
              : "Highest level reached 🌳"}
          </div>
        </div>
      </header>

      <nav className="day-nav" aria-label="Choose day">
        <Button variant="ghost" onClick={() => setSelectedDate(addDays(selectedDate, -1))}>
          ← Previous day
        </Button>
        <span className="day-nav-label">
          {isToday ? "Today" : fmtDate(selectedDate)}
        </span>
        <span className="row">
          {!isToday && (
            <Button variant="ghost" onClick={() => setSelectedDate(todayKey)}>Today</Button>
          )}
          <Button
            variant="ghost"
            disabled={selectedDate >= todayKey}
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
          >
            Next day →
          </Button>
        </span>
      </nav>

      <AnimatePresence>
        {levelUp && (
          <motion.div
            className="banner level-up"
            role="status"
            initial={reduce ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <span>🌳 Level up — you've reached <strong>{levelUp}</strong>. Grow at your own pace.</span>
            <button className="iconbtn" aria-label="Dismiss" onClick={() => setLevelUp(null)}>✕</button>
          </motion.div>
        )}
      </AnimatePresence>


      <Reveal>
        <Card>
          <SectionHeading
            title="Daily focus"
            hint="One gentle intention for today."
            action={phase === "morning" ? <span className="now-tag">☀️ this morning</span> : undefined}
          />
          <input
            type="text"
            value={day.focus ?? ""}
            placeholder="Today, I want to…"
            aria-label="Daily focus"
            onChange={(e) => patchDay(selectedDate, (d) => { d.focus = e.target.value; })}
          />
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            title="Watering my garden"
            hint="Every habit you finish grows a flower and earns XP."
          />
          <div className={allDone ? "garden garden-full" : "garden"} aria-hidden="true">
            {state.habits.map((h, i) => {
              const isDone = day.doneHabits.includes(h.id);
              return (
                <motion.span
                  key={h.id}
                  className={isDone ? "flower" : "flower seed"}
                  animate={
                    reduce
                      ? { scale: 1 }
                      : isDone
                        ? { scale: [0.4, 1.25, 1], rotate: [0, -6, 0] }
                        : { scale: 1 }
                  }
                  transition={{ duration: 0.55, ease: "easeOut" }}
                >
                  {isDone ? FLOWERS[i % FLOWERS.length] : "🌱"}
                </motion.span>
              );
            })}
          </div>
          <div style={{ height: 14 }} />
          {state.habits.map((h) => {
            const isDone = day.doneHabits.includes(h.id);
            return (
              <button
                key={h.id}
                className={isDone ? "habit done" : "habit"}
                aria-pressed={isDone}
                onClick={() => toggleHabit(h.id, h.xp)}
              >
                <span className="icon" aria-hidden="true">{h.icon}</span>
                <span className="name">{h.name}</span>
                <span className="xp">+{h.xp} XP</span>
                <AnimatePresence>
                  {xpPop?.id === h.id && (
                    <motion.span
                      key={xpPop.key}
                      className="xp-pop"
                      initial={reduce ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: -14 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                      aria-hidden="true"
                    >
                      +{xpPop.xp} XP 🌷
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="tick" aria-hidden="true">{isDone ? "✓" : ""}</span>
              </button>
            );
          })}
          {state.habits.length === 0 && (
            <EmptyState>No habits yet — plant your first one below 🌿</EmptyState>
          )}
          <div className="addrow">
            <input
              type="text"
              value={newHabit}
              placeholder="Add a habit for every day…"
              aria-label="Add a habit"
              onChange={(e) => setNewHabit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") document.getElementById("today-add-habit")?.click();
              }}
            />
            <Button
              id="today-add-habit"
              variant="ghost"
              onClick={() => {
                if (!newHabit.trim()) return;
                patch((st) => {
                  st.habits.push({ id: uid(), name: newHabit.trim(), icon: "🌱", xp: 10 });
                  return st;
                });
                setNewHabit("");
              }}
            >
              Add habit
            </Button>
          </div>
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            Rename or remove habits in <Link href="/settings">Settings</Link>.
          </p>
        </Card>
      </Reveal>

      <div className="grid2">
        <Reveal>
          <Card>
            <SectionHeading
              title="Drink water"
              hint={`Every sip → one tap 💧 ${day.water} of ${state.settings.waterGoal} glasses`}
            />
            <div className="glasses">
              {Array.from({ length: state.settings.waterGoal }).map((_, i) => (
                <button
                  key={i}
                  className="glass"
                  aria-label={`Glass ${i + 1}${day.water > i ? ", filled" : ""}`}
                  aria-pressed={day.water > i}
                  onClick={() =>
                    patchDay(selectedDate, (d) => {
                      d.water = d.water === i + 1 ? i : i + 1;
                    })
                  }
                >
                  <span className="fill" style={{ height: day.water > i ? "88%" : "0%" }} />
                </button>
              ))}
            </div>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading
              title="Check in"
              hint="How's the mood, how's the energy?"
              action={phase === "afternoon" ? <span className="now-tag">🪸 this afternoon</span> : undefined}
            />
            <div className="faces" role="group" aria-label="Mood">
              {MOODS.map((m, i) => (
                <button
                  key={m}
                  className={day.mood === i + 1 ? "face sel" : "face"}
                  aria-label={`Mood ${i + 1} of 5`}
                  aria-pressed={day.mood === i + 1}
                  onClick={() => patchDay(selectedDate, (d) => { d.mood = i + 1; })}
                >
                  {m}
                </button>
              ))}
            </div>
            <label className="small">Energy</label>
            <div className="dots" role="group" aria-label="Energy">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  aria-label={`Energy ${n} of 5`}
                  aria-pressed={day.energy === n}
                  className={(day.energy ?? 0) >= n ? "dot on" : "dot"}
                  onClick={() => patchDay(selectedDate, (d) => { d.energy = n; })}
                />
              ))}
            </div>
            <label className="small">Sleep last night</label>
            <div className="row spread">
              <Button
                variant="ghost"
                onClick={() =>
                  patchDay(selectedDate, (d) => {
                    d.sleepMinutes = Math.max(0, (d.sleepMinutes ?? 420) - 30);
                  })
                }
              >
                − 30m
              </Button>
              <strong style={{ fontFamily: "var(--serif)", fontSize: 20 }}>
                {day.sleepMinutes == null
                  ? "—"
                  : `${Math.floor(day.sleepMinutes / 60)}h ${day.sleepMinutes % 60 ? `${day.sleepMinutes % 60}m` : ""}`}
              </strong>
              <Button
                variant="ghost"
                onClick={() =>
                  patchDay(selectedDate, (d) => {
                    d.sleepMinutes = (d.sleepMinutes ?? 420) + 30;
                  })
                }
              >
                + 30m
              </Button>
            </div>
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            title="How are you, really? 🌙"
            hint="Three good things, then whatever's on your mind."
            action={phase === "evening" || phase === "night"
              ? <span className="now-tag">🌙 this evening</span> : undefined}
          />
          {day.goodThings.map((g, i) => (
            <div className="good" key={i}>
              <span className="n" aria-hidden="true">{i + 1}</span>
              <input
                type="text"
                value={g}
                aria-label={`Good thing ${i + 1}`}
                placeholder={["morning light", "a small win", "someone kind"][i]}
                onChange={(e) =>
                  patchDay(selectedDate, (d) => { d.goodThings[i] = e.target.value; })
                }
              />
            </div>
          ))}
          <label className="small" htmlFor="journal-today">🪶 On your mind</label>
          <textarea
            id="journal-today"
            value={day.journal}
            placeholder="Today felt…"
            onChange={(e) => {
              patchDay(selectedDate, (d) => { d.journal = e.target.value; });
              setSavedAt(new Date().toLocaleTimeString("en-IN", {
                hour: "numeric", minute: "2-digit",
              }));
            }}
          />
          <div className="saved">
            {savedAt ? `Saved ${savedAt} ✓` : "Saves as you type ✓"}
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            title="Breathe"
            hint="Four counts in, hold, out, rest. A minute is plenty."
          />
          <div className="breath-wrap">
            <motion.div
              className="breath"
              animate={
                breathing && !reduce
                  ? { scale: breathPhase === "breathe in" || breathPhase === "hold" ? 1.35 : 1 }
                  : { scale: 1 }
              }
              transition={{ duration: 4, ease: "easeInOut" }}
              aria-live="polite"
            >
              {breathing ? breathPhase : "ready?"}
            </motion.div>
          </div>
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <Button
              onClick={() => {
                if (!breathing) setBreathCycles(0);
                setBreathing((b) => !b);
              }}
            >
              {breathing ? "Stop" : "Start breathing"}
            </Button>
            {(breathing || breathCycles > 0) && (
              <div className="hint" style={{ marginTop: 10, marginBottom: 0 }} role="status">
                {breathCycles} full cycle{breathCycles === 1 ? "" : "s"} completed
                {breathCycles >= 4 ? " — nicely done 🌿" : ""}
              </div>
            )}
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <section className="day-summary" aria-label="Day summary">
          <div className="eyebrow" style={{ textAlign: "center" }}>
            {isToday ? "Today so far" : fmtDate(selectedDate)}
          </div>
          <div className="summary-grid">
            <div><div className="summary-big">{completion}%</div><div className="summary-label">habits tended</div></div>
            <div><div className="summary-big">+{dayXp}</div><div className="summary-label">XP earned</div></div>
            <div><div className="summary-big">{day.water}/{state.settings.waterGoal}</div><div className="summary-label">glasses of water</div></div>
            <div><div className="summary-big">{day.mood ? MOODS[day.mood - 1] : "—"}</div><div className="summary-label">mood</div></div>
          </div>
          <p className="closing-line" style={{ margin: "18px 0 0" }}>
            {allDone
              ? "Every star is shining. Rest well 🌙"
              : completion >= 50
                ? "More than halfway — the garden notices."
                : "Small things, tended daily, become a life."}
          </p>
        </section>
      </Reveal>
    </>
  );
}

export function TodayHeading() {
  return (
    <PageHeading eyebrow="Today" title="Your day, gently" sub="Small things, tended daily." />
  );
}
