"use client";

// Home — Phase 2: an immersive, continuous scrolling overview.
// A time-aware hero, then compact *interactive* widgets (habits, water and
// mood can be tended right here), a rhythm-of-the-day story strip, and
// snapshots of Week / Growth / Life / Journal. Everything reads real data;
// deeper work lives on the dedicated pages.

import Link from "next/link";
import {
  AnimatePresence, motion, useReducedMotion, useScroll, useTransform,
} from "framer-motion";
import { useRef, useState } from "react";
import Scene from "@/components/Scene";
import { usePlanner } from "@/components/planner/PlannerProvider";
import {
  Button, Card, LeafDivider, MOODS, Pill, ProgressBar, Reveal,
  SectionHeading, fmtDate, inr,
} from "@/components/ui/primitives";
import {
  addDays, doneCount, emptyDay, fromKey, greetingForHour, levelFor,
  plansForDay, streakFor, toKey, totalXp, uid,
} from "@/lib/store";
import { spineFor } from "@/lib/books";

const FLOWERS = ["🌷", "🌼", "🌸", "🌻", "🪻", "🌺", "🌹", "🪷", "🌾", "🍀"];

const RHYTHM = [
  { label: "Morning", hint: "meadow light", range: [5, 12], icon: "🌤️" },
  { label: "Afternoon", hint: "coral calm", range: [12, 17], icon: "🪸" },
  { label: "Evening", hint: "koi pond gold", range: [17, 22], icon: "🐠" },
  { label: "Night", hint: "stars & rest", range: [22, 29], icon: "🌙" },
] as const;

export default function HomeView() {
  const { state, patch, patchDay, todayKey, hour, theme } = usePlanner();
  const [quickTitle, setQuickTitle] = useState("");
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef, offset: ["start start", "end start"],
  });
  const sceneY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 42]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -18]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.9], [1, reduce ? 1 : 0.35]);

  const day = state.days[todayKey] ?? emptyDay();
  const done = doneCount(state, day);
  const allDone = state.habits.length > 0 && done >= state.habits.length;
  const xp = totalXp(state);
  const level = levelFor(xp);
  const streak = streakFor(state, todayKey);
  const hourNorm = hour < 5 ? hour + 24 : hour;

  const monday = (() => {
    const d = fromKey(todayKey);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return toKey(d);
  })();
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekDone = weekKeys.reduce(
    (sum, k) => sum + (state.days[k] ? doneCount(state, state.days[k]) : 0), 0
  );
  const weekPossible = state.habits.length * 7;

  const todaysPlans = plansForDay(state, todayKey);
  const activeGoal = state.goals.find((g) => !g.archived);
  const goalDone = activeGoal?.milestones.filter((m) => m.done).length ?? 0;
  const reading = state.books.find((b) => b.status === "reading");
  const monthPrefix = todayKey.slice(0, 7);
  const monthOut = state.money
    .filter((m) => m.type === "out" && m.date.startsWith(monthPrefix))
    .reduce((sum, m) => sum + m.amount, 0);
  const monthSaved = state.money
    .filter((m) => m.type === "save" && m.date.startsWith(monthPrefix))
    .reduce((sum, m) => sum + m.amount, 0);
  const latestJournal = Object.entries(state.days)
    .filter(([, d]) => d.journal.trim())
    .sort(([a], [b]) => b.localeCompare(a))[0];

  const toggleHabit = (id: string, habitXp: number) =>
    patchDay(todayKey, (d) => {
      if (d.doneHabits.includes(id)) {
        d.doneHabits = d.doneHabits.filter((x) => x !== id);
        if (d.habitXp) delete d.habitXp[id];
      } else {
        d.doneHabits = [...d.doneHabits, id];
        d.habitXp = { ...(d.habitXp ?? {}), [id]: habitXp };
      }
    });

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 22 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.65, delay, ease: "easeOut" as const },
        };

  return (
    <>
      {/* ── hero ─────────────────────────────────────────────────────── */}
      <motion.header
        ref={heroRef}
        className="hero hero-home"
        style={{ opacity: heroOpacity }}
      >
        <motion.div className="hero-scene" style={{ y: sceneY }}>
          <AnimatePresence mode="wait">
            <Scene key={theme} theme={theme} />
          </AnimatePresence>
        </motion.div>
        <motion.div className="hero-text" style={{ y: textY }}>
          <motion.div className="date" {...rise(0.05)}>{fmtDate(todayKey)}</motion.div>
          <motion.h1 {...rise(0.14)}>
            {greetingForHour(hour)}, {state.settings.name}
          </motion.h1>
          <motion.div className="sub" {...rise(0.24)}>
            {allDone
              ? "Every star is shining. All done ✨"
              : day.focus?.trim()
                ? `Today's focus: ${day.focus}`
                : "Grow at your own pace 🌿"}
          </motion.div>
          <motion.div className="hero-meta" {...rise(0.34)}>
            <Pill>🌿 {level.current.name} · {xp} XP</Pill>
            <Pill>🔥 {streak} day streak</Pill>
            <Pill>✅ {done}/{state.habits.length} habits</Pill>
          </motion.div>
          <motion.div {...rise(0.42)}>
            <ProgressBar value={level.progress} label="Progress to next level" />
            <div className="sub" style={{ fontSize: 13.5, marginTop: 7 }}>
              {level.next
                ? `${level.next.xp - xp} XP to ${level.next.name}`
                : "Highest level reached 🌳"}
            </div>
          </motion.div>
        </motion.div>
        <div className="scroll-cue" aria-hidden="true">
          <span>scroll</span>
          <motion.span
            animate={reduce ? {} : { y: [0, 6, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          >
            ↓
          </motion.span>
        </div>
      </motion.header>

      {/* ── important dates: dashboard shows them only on the day ─────── */}
      {todaysPlans.length > 0 && (
        <Reveal>
          <Card className="today-plan">
            <SectionHeading
              title="Today 🗓️"
              hint="An important date you saved for today."
              action={<Link className="btn ghost" href="/life">Open Life →</Link>}
            />
            {todaysPlans.map((plan) => (
              <div key={plan.id} className="item">
                <div className="grow">
                  <div className="title">{plan.title} 🎉</div>
                  {plan.note && <div className="meta">{plan.note}</div>}
                </div>
              </div>
            ))}
          </Card>
        </Reveal>
      )}

      {/* ── quick to-do: capture sudden tasks before they slip away ───── */}
      <Reveal>
        <Card className="quick-todo">
          <SectionHeading
            title="Quick to-do ✏️"
            hint="Sudden task? Note it here. It stays until you tick it off."
          />
          {state.quickTasks.length === 0 && (
            <p className="hint" style={{ margin: 0 }}>Nothing waiting. Nice and clear 🌿</p>
          )}
          {[...state.quickTasks]
            .sort((a, b) => Number(a.done) - Number(b.done))
            .map((task) => (
              <div key={task.id} className="row" style={{ gap: 4 }}>
                <button
                  className={task.done ? "milestone done" : "milestone"}
                  style={{ marginTop: 0 }}
                  aria-pressed={task.done}
                  onClick={() =>
                    patch((st) => {
                      const t = st.quickTasks.find((x) => x.id === task.id)!;
                      t.done = !t.done;
                      return st;
                    })
                  }
                >
                  <span className="box" aria-hidden="true">{task.done ? "✓" : ""}</span>
                  {task.title}
                </button>
                <button
                  className="iconbtn"
                  aria-label={`Delete quick task ${task.title}`}
                  onClick={() =>
                    patch((st) => {
                      st.quickTasks = st.quickTasks.filter((x) => x.id !== task.id);
                      return st;
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
          <div className="addrow">
            <input
              type="text"
              value={quickTitle}
              placeholder="e.g. Call the plumber, buy batteries…"
              aria-label="New quick task"
              onChange={(e) => setQuickTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !quickTitle.trim()) return;
                patch((st) => {
                  st.quickTasks.push({ id: uid(), title: quickTitle.trim(), done: false });
                  return st;
                });
                setQuickTitle("");
              }}
            />
            <Button
              onClick={() => {
                if (!quickTitle.trim()) return;
                patch((st) => {
                  st.quickTasks.push({ id: uid(), title: quickTitle.trim(), done: false });
                  return st;
                });
                setQuickTitle("");
              }}
            >
              Add
            </Button>
            {state.quickTasks.some((t) => t.done) && (
              <Button
                variant="ghost"
                onClick={() =>
                  patch((st) => {
                    st.quickTasks = st.quickTasks.filter((t) => !t.done);
                    return st;
                  })
                }
              >
                Clear done
              </Button>
            )}
          </div>
        </Card>
      </Reveal>

      {/* ── today's garden, tendable from Home ───────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="Today in your garden"
            hint="Tend habits right here — each one blooms and earns XP."
            action={<Link className="btn ghost" href="/today">Open Today →</Link>}
          />
          <div className="garden" aria-hidden="true">
            {state.habits.map((h, i) => {
              const isDone = day.doneHabits.includes(h.id);
              return (
                <motion.span
                  key={h.id}
                  className={isDone ? "flower" : "flower seed"}
                  animate={
                    reduce ? { scale: 1 }
                    : isDone ? { scale: [0.4, 1.25, 1], rotate: [0, -6, 0] }
                    : { scale: 1 }
                  }
                  transition={{ duration: 0.55, ease: "easeOut" }}
                >
                  {isDone ? FLOWERS[i % FLOWERS.length] : "🌱"}
                </motion.span>
              );
            })}
          </div>
          <div className="home-habits">
            {state.habits.map((h) => {
              const isDone = day.doneHabits.includes(h.id);
              return (
                <button
                  key={h.id}
                  className={isDone ? "home-habit done" : "home-habit"}
                  aria-pressed={isDone}
                  onClick={() => toggleHabit(h.id, h.xp)}
                >
                  <span aria-hidden="true">{h.icon}</span>
                  <span className="home-habit-name">{h.name}</span>
                  <span className="tick" aria-hidden="true">{isDone ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
          <label className="small" htmlFor="home-focus">Daily focus</label>
          <input
            id="home-focus"
            type="text"
            value={day.focus ?? ""}
            placeholder="Today, I want to…"
            onChange={(e) => patchDay(todayKey, (d) => { d.focus = e.target.value; })}
          />
        </Card>
      </Reveal>

      {/* ── water + check-in, interactive ────────────────────────────── */}
      <div className="grid2">
        <Reveal>
          <Card>
            <SectionHeading
              title="Water"
              hint={`${day.water} of ${state.settings.waterGoal} glasses — every sip counts.`}
            />
            <div className="row" style={{ gap: 16 }}>
              <div className="big-glass" aria-hidden="true">
                <span
                  className="fill"
                  style={{ height: `${Math.min(100, (day.water / state.settings.waterGoal) * 100)}%` }}
                />
              </div>
              <div>
                <div className="widget-big">
                  {day.water}
                  <span style={{ fontSize: 17, color: "var(--muted)" }}>
                    {" "}/ {state.settings.waterGoal}
                  </span>
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <Button
                    onClick={() =>
                      patchDay(todayKey, (d) => {
                        d.water = Math.min(state.settings.waterGoal, d.water + 1);
                      })
                    }
                  >
                    + One glass 💧
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label="Remove one glass"
                    onClick={() =>
                      patchDay(todayKey, (d) => { d.water = Math.max(0, d.water - 1); })
                    }
                  >
                    −
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal>
          <Card>
            <SectionHeading
              title="Check in"
              hint={
                day.sleepMinutes
                  ? `Slept ${Math.floor(day.sleepMinutes / 60)}h ${day.sleepMinutes % 60 ? `${day.sleepMinutes % 60}m` : ""} last night.`
                  : "Five seconds, honestly."
              }
            />
            <div className="faces" role="group" aria-label="Mood">
              {MOODS.map((m, i) => (
                <button
                  key={m}
                  className={day.mood === i + 1 ? "face sel" : "face"}
                  aria-label={`Mood ${i + 1} of 5`}
                  aria-pressed={day.mood === i + 1}
                  onClick={() => patchDay(todayKey, (d) => { d.mood = i + 1; })}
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
                  onClick={() => patchDay(todayKey, (d) => { d.energy = n; })}
                />
              ))}
            </div>
          </Card>
        </Reveal>
      </div>

      {/* ── rhythm of the day ────────────────────────────────────────── */}
      <Reveal>
        <section className="rhythm" aria-label="Rhythm of your day">
          <div className="eyebrow" style={{ textAlign: "center" }}>
            Your planner changes with your day
          </div>
          <div className="rhythm-track">
            {RHYTHM.map((phase) => {
              const active = hourNorm >= phase.range[0] && hourNorm < phase.range[1];
              return (
                <div key={phase.label} className={active ? "rhythm-phase active" : "rhythm-phase"}>
                  <div className="rhythm-icon" aria-hidden="true">{phase.icon}</div>
                  <div className="rhythm-label">{phase.label}</div>
                  <div className="rhythm-hint">{phase.hint}</div>
                  {active && <div className="rhythm-now">you are here</div>}
                </div>
              );
            })}
          </div>
          <LeafDivider />
        </section>
      </Reveal>

      {/* ── week strip ───────────────────────────────────────────────── */}
      <Reveal>
        <Card>
          <SectionHeading
            title="This week"
            hint={`${weekDone} of ${weekPossible} habits tended (${weekPossible ? Math.round((weekDone / weekPossible) * 100) : 0}%).`}
            action={<Link className="btn ghost" href="/week">Open Week →</Link>}
          />
          <div className="week">
            {weekKeys.map((key) => {
              const d = state.days[key];
              const pct = state.habits.length && d
                ? (doneCount(state, d) / state.habits.length) * 100 : 0;
              return (
                <Link
                  key={key}
                  href="/week"
                  className={`daycell${key === todayKey ? " today" : ""}`}
                  style={{ textDecoration: "none" }}
                  aria-label={`${key}${key === todayKey ? ", today" : ""}`}
                >
                  <div className="dow">
                    {fromKey(key).toLocaleDateString("en-IN", { weekday: "short" })}
                  </div>
                  <div className="dnum">{fromKey(key).getDate()}</div>
                  <div className="face-sm">{d?.mood ? MOODS[d.mood - 1] : "·"}</div>
                  <div className="bar"><div style={{ width: `${pct}%` }} /></div>
                </Link>
              );
            })}
          </div>
        </Card>
      </Reveal>

      {/* ── growth / life / journal snapshots ────────────────────────── */}
      <div className="grid3">
        <Reveal>
          <Link href="/growth" className="card widget">
            <div className="widget-label">Growth</div>
            {activeGoal ? (
              <>
                <div className="widget-big" style={{ fontSize: 22 }}>{activeGoal.title}</div>
                {activeGoal.milestones.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <ProgressBar
                      value={goalDone / activeGoal.milestones.length}
                      label="Goal milestone progress"
                    />
                  </div>
                )}
                <div className="widget-sub">
                  {activeGoal.milestones.length > 0
                    ? `${goalDone}/${activeGoal.milestones.length} milestones`
                    : "No milestones yet — tap to add the first step"}
                  {reading ? ` · reading “${reading.title}”` : ""}
                </div>
              </>
            ) : (
              <>
                <div className="widget-big" style={{ fontSize: 22 }}>Plant a goal 🌱</div>
                <div className="widget-sub">
                  {reading ? `Reading “${reading.title}”` : "Goals and books live here"}
                </div>
              </>
            )}
            {state.books.length > 0 && (
              <>
                <div className="mini-shelf" aria-hidden="true">
                  {state.books.slice(0, 9).map((b) => {
                    const sp = spineFor(b);
                    return (
                      <span
                        key={b.id} className="mini-spine"
                        style={{
                          width: Math.round(sp.width * 0.42),
                          height: Math.round(sp.height * 0.32),
                          background: sp.colour.bg,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="mini-shelf-plank" aria-hidden="true" />
              </>
            )}
          </Link>
        </Reveal>
        <Reveal>
          <Link href="/life" className="card widget">
            <div className="widget-label">Life · this month</div>
            <div className="widget-big">{inr(monthSaved)} <span style={{ fontSize: 15, color: "var(--muted)" }}>saved</span></div>
            <div className="widget-sub">{inr(monthOut)} spent so far this month</div>
          </Link>
        </Reveal>
        <Reveal>
          <Link href="/journal" className="card widget">
            <div className="widget-label">From your journal</div>
            {latestJournal ? (
              <>
                <p className="journal-quote">“{latestJournal[1].journal.trim()}”</p>
                <div className="widget-sub">{fmtDate(latestJournal[0])}</div>
              </>
            ) : (
              <>
                <div className="widget-big" style={{ fontSize: 22 }}>A blank page 🪶</div>
                <div className="widget-sub">Your first reflection will live here</div>
              </>
            )}
          </Link>
        </Reveal>
      </div>

      <Reveal>
        <section className="home-closing">
          <p className="closing-line">
            {allDone
              ? "The garden is tended. Rest well tonight 🌙"
              : hourNorm >= 22
                ? "The day is nearly done — a few lines in your journal?"
                : "Small things, tended daily, become a life."}
          </p>
          <div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
            <Link className="btn" href="/today">Open Today</Link>
            <Link className="btn ghost" href="/journal">Evening reflection</Link>
            <Link className="btn ghost" href="/settings">Pick your vibe</Link>
          </div>
        </section>
      </Reveal>
    </>
  );
}
