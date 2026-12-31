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
  Button, Card, MOODS, Pill, ProgressBar,
  SectionHeading, fmtDate, inr,
} from "@/components/ui/primitives";
import { useHomeMotion } from "./homeMotion";
import QuickUpdate from "./QuickUpdate";
import {
  addDays, doneCount, emptyDay, fromKey, greetingForHour, levelFor,
  habitConsistency, nextPlanDate, plansForDay, streakFor, toKey, totalXp, uid,
} from "@/lib/store";
import { spineFor } from "@/lib/books";
import { FLOWERS, parseQuickCapture } from "@/lib/bloom";
import { MODULES } from "@/lib/modules";
import { gymHubSummary } from "@/features/gym/hub";
import { GardenTree, HabitTiles, MoodCheckin, WaterGlass } from "@/components/planner/widgets";

export default function HomeView() {
  const { state, patch, patchDay, todayKey, hour, theme, lighting } = usePlanner();
  const [quickTitle, setQuickTitle] = useState("");
  const [waterNonce, setWaterNonce] = useState(0);
  const [bloomNonce, setBloomNonce] = useState(0);
  const [popId, setPopId] = useState<string | null>(null);
  const [sky, setSky] = useState<string | null>(null);
  const [capture, setCapture] = useState("");
  const [captureMsg, setCaptureMsg] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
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
  const upcoming = state.plans
    .map((plan) => ({ plan, date: nextPlanDate(plan, addDays(todayKey, 1)) }))
    .filter((x): x is { plan: typeof x.plan; date: string } => x.date !== null)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const openTasks = state.quickTasks.filter((t) => !t.done).length;
  const nextMilestone = state.goals
    .filter((g) => !g.archived)
    .flatMap((g) => g.milestones.filter((m) => !m.done).map((m) => ({ goal: g, milestone: m })))[0];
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

  const moodHistory = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(todayKey, i - 6);
    const d = state.days[key];
    return { key, mood: d?.mood ?? null, energy: d?.energy ?? null };
  });
  const consistency = Object.fromEntries(
    state.habits.map((h) => [h.id, habitConsistency(state, h.id, todayKey)])
  );

  const toggleHabit = (id: string, habitXp: number) => {
    if (!day.doneHabits.includes(id)) {
      setBloomNonce((n) => n + 1);
      setPopId(id);
      window.setTimeout(() => setPopId((cur) => (cur === id ? null : cur)), 950);
    }
    patchDay(todayKey, (d) => {
      if (d.doneHabits.includes(id)) {
        d.doneHabits = d.doneHabits.filter((x) => x !== id);
        if (d.habitXp) delete d.habitXp[id];
      } else {
        d.doneHabits = [...d.doneHabits, id];
        d.habitXp = { ...(d.habitXp ?? {}), [id]: habitXp };
      }
    });
  };

  useHomeMotion(rootRef, { waterNonce, bloomNonce, xp });

  return (
    <div ref={rootRef} className="home-motion">
      {/* ── Bloom Overview hero: luminous landscape + today's garden ── */}
      <header className="bloom-hero" data-sky={sky ?? (lighting === "sunrise" ? "dawn" : lighting)}>
        <div className="bloom-hero-inner">
          <div className="date">{fmtDate(todayKey)} · Verve ✦ 2027</div>
          <h1>{greetingForHour(hour)}, {state.settings.name}.<br /><em>See your habits come to life.</em></h1>
          <div className="sub" style={{ color: "#fff" }}>
            From sunrise… to moonlight. {done}/{state.habits.length} rituals bloomed · {xp} XP · 🔥 {streak} day streak
            {day.focus?.trim() ? ` · Focus: ${day.focus}` : ""}
          </div>
          <div className="bloom-sky" role="group" aria-label="Sky">
            {[["dawn","🌅 Dawn"],["day","☀️ Day"],["sunset","🌇 Sunset"],["night","🌙 Night"]].map(([id,label]) => (
              <button key={id} className={(sky ?? (lighting === "sunrise" ? "dawn" : lighting)) === id ? "sel" : ""}
                aria-pressed={(sky ?? (lighting === "sunrise" ? "dawn" : lighting)) === id}
                onClick={() => setSky(id)}>{label}</button>
            ))}
          </div>
          <div className="bloom-garden" aria-label="Today's garden">
            {state.habits.map((h, i) => {
              const isDone = day.doneHabits.includes(h.id);
              return (
                <button key={h.id} className={`bloom-flower${isDone ? " done" : ""}`}
                  aria-pressed={isDone} onClick={() => toggleHabit(h.id, h.xp)}>
                  <span className="fl" aria-hidden="true">{isDone ? FLOWERS[i % FLOWERS.length] : "🌱"}</span>
                  <span className="fn">{h.icon} {h.name}</span>
                  <span className="fx">{isDone ? `Bloomed · +${h.xp} XP` : `Tap to bloom · ${h.xp} XP`}</span>
                </button>
              );
            })}
            {state.habits.length === 0 && <p style={{ color: "#fff" }}>Your garden is waiting for its first habit — add one in Habits.</p>}
          </div>
          <div style={{ marginTop: 12 }}>
            <ProgressBar value={level.progress} label="Progress to next level" />
            <div className="sub" style={{ color: "#fff", fontSize: 13 }}>
              🌿 {level.current.name}{level.next ? ` · ${level.next.xp - xp} XP to ${level.next.name}` : " · highest level 🌳"}
            </div>
          </div>
        </div>
      </header>

      <div className="bloom-rooms">
        <div className="bloom-room-card">
          <span className="ic" aria-hidden="true">📅</span><b>Agenda today</b>
          {state.events.filter((e) => e.date === todayKey).sort((a,b)=>a.startMin-b.startMin).slice(0,3).map((e) => (
            <small key={e.id} style={{ display: "block" }}>
              {String(Math.floor(e.startMin/60)).padStart(2,"0")}:{String(e.startMin%60).padStart(2,"0")} · {e.title}
            </small>
          ))}
          {state.events.every((e) => e.date !== todayKey) && <small>Nothing scheduled — a clear sky.</small>}
          <small style={{ display: "block", marginTop: 6 }}><Link href="/week">Open Agenda →</Link></small>
        </div>
        <div className="bloom-room-card">
          <span className="ic" aria-hidden="true">💧</span><b>Hydration</b>
          <small>{day.water} of {state.settings.waterGoal} glasses — a glass at a time.</small>
          <div className="jar-bar" style={{ marginTop: 8 }}><div style={{ width: `${Math.min(100,(day.water/Math.max(1,state.settings.waterGoal))*100)}%` }} /></div>
        </div>
        <div className="bloom-room-card">
          <span className="ic" aria-hidden="true">🌙</span><b>Sleep</b>
          <small>{day.sleepMinutes ? `${Math.floor(day.sleepMinutes/60)}h ${day.sleepMinutes%60}m last night. Rest is progress, too.` : "Log last night in Habits — rest is progress, too."}</small>
        </div>
        <div className="bloom-room-card">
          <span className="ic" aria-hidden="true">✨</span><b>Quick capture</b>
          <small>“Coffee with Mia tomorrow 5pm”</small>
          <div className="addrow" style={{ marginTop: 8 }}>
            <input type="text" value={capture} placeholder="What's on your mind?"
              aria-label="Quick capture" onChange={(e) => setCapture(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("capture-add")?.click(); }} />
            <Button id="capture-add" onClick={() => {
              const parsed = parseQuickCapture(capture, todayKey);
              if (!parsed) return;
              patch((st) => { st.events.push({ id: uid(), ...parsed, durationMin: 60 }); return st; });
              setCaptureMsg(`Added “${parsed.title}” to ${parsed.date}.`);
              setCapture("");
            }}>Add</Button>
          </div>
          {captureMsg && <small role="status">{captureMsg}</small>}
        </div>
      </div>

      <nav className="bloom-rooms" aria-label="Rooms">
        {[
          ["/growth#reading-nook","📚","Reading nook", reading ? `Reading “${reading.title}”` : "Pick up where you left off"],
          ["/life#happiness-jar","💜","Happiness jar", `${state.bloom.happiness.length} moments kept`],
          ["/life#future-me","✉️","Dear future me", `${state.bloom.letters.filter((l)=>!l.openedAt).length} sealed`],
          ["/life#savings-jars","🫙","Savings jars", `${state.bloom.savingsJars.length} jars growing`],
          ["/life#year-in-colour","🎨","Year in colour","Your mood, all year"],
          ["/journal","📓","Notebook","A quiet ending to the day"],
        ].map(([href,ic,title,sub]) => (
          <Link key={href} href={href} className="bloom-room-card">
            <span className="ic" aria-hidden="true">{ic}</span><b>{title}</b><small>{sub}</small>
          </Link>
        ))}
      </nav>

      <div data-home-reveal><QuickUpdate /></div>

      {/* ── mini-app launcher (Personal OS): registry-driven entries.
          Gym gets the rich G5 hub card (live signals, botanical hub
          identity with a subtle ember hint — not the forge itself). ── */}
      {MODULES.filter((m) => m.enabled).map((m) => {
        if (m.id !== "gym") {
          return (
            <div data-home-reveal key={m.id}>
              <Link href={m.href} className={`module-entry module-${m.id}`}
                aria-label={`Open ${m.title} — ${m.tagline}`}>
                <span className="module-entry-icon" aria-hidden="true">{m.icon}</span>
                <span className="module-entry-text">
                  <strong>{m.title} · {m.tagline}</strong>
                  <small>{m.summary(state, todayKey)}</small>
                </span>
                <span className="module-entry-arrow" aria-hidden="true">→</span>
              </Link>
            </div>
          );
        }
        const g = gymHubSummary(state.gym, todayKey);
        return (
          <div data-home-reveal key={m.id}>
            <section className="module-entry module-gym module-gym-rich"
              aria-label="Gym">
              <span className="module-entry-icon" aria-hidden="true">{m.icon}</span>
              <span className="module-entry-text">
                <strong>Gym</strong>
                {g.state === "empty" ? (
                  <small>
                    Your training space is ready — add your 6-day plan and
                    the muscle map starts lighting up.
                  </small>
                ) : (
                  <>
                    <small>
                      {g.state === "active"
                        ? <>🔥 In progress: <b>{g.resumeTitle}</b></>
                        : g.nextRoutine && (
                          <>
                            {g.nextRoutine.assignedToday ? "Today" : "Next in rotation"}:{" "}
                            <b>{g.nextRoutine.name}</b>
                            {g.nextRoutine.focus ? ` · ${g.nextRoutine.focus}` : ""}
                          </>
                        )}
                      {g.sets && (
                        g.sets.left === 0 && g.sets.planned > 0
                          ? " · all sets done 🔥"
                          : ` · ${g.sets.done}/${g.sets.planned} sets · ${g.sets.left} left`
                      )}
                    </small>
                    <span className="module-gym-signals">
                      <span>Body {g.bodyLit}% lit ({g.litGroups}/7)</span>
                      {g.dayStreak > 0 && <span>🔥 {g.dayStreak}-day streak</span>}
                      {g.weekStreak > 0 && <span>{g.weekStreak}-week streak</span>}
                      {g.lastWorkout && (
                        <span>Last: {g.lastWorkout.title} · {fmtDate(g.lastWorkout.date)}</span>
                      )}
                    </span>
                    <span className="module-gym-lit" aria-hidden="true">
                      <span style={{ width: `${g.bodyLit}%` }} />
                    </span>
                  </>
                )}
              </span>
              <span className="module-gym-actions">
                <Link className="module-gym-cta" href={g.ctaHref}>
                  {g.state === "active" ? "Resume →" : g.state === "empty" ? "Add plan →" : "Start →"}
                </Link>
                <Link className="module-gym-open" href="/gym"
                  aria-label="Open Gym">Open Gym</Link>
              </span>
            </section>
          </div>
        );
      })}

      {/* ── important dates: dashboard shows them only on the day ─────── */}
      {todaysPlans.length > 0 && (
        <div data-home-reveal>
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
        </div>
      )}

      {(upcoming || openTasks > 0 || nextMilestone) && (
        <div data-home-reveal>
          <Card className="coming-up">
            <div className="coming-up-row">
              <span className="coming-up-label">Coming up</span>
              {upcoming && (
                <Link href="/life" className="coming-up-item">
                  🗓️ {upcoming.plan.title} · {fmtDate(upcoming.date)}
                </Link>
              )}
              {openTasks > 0 && (
                <span className="coming-up-item">✏️ {openTasks} quick task{openTasks === 1 ? "" : "s"} open</span>
              )}
              {nextMilestone && (
                <Link href="/growth" className="coming-up-item">
                  🎯 Next step: {nextMilestone.milestone.title}
                </Link>
              )}
              <Link href="/today" className="coming-up-item">🪷 Breathe for a minute</Link>
            </div>
          </Card>
        </div>
      )}

      <div className="board">
      {/* ── quick to-do: capture sudden tasks before they slip away ───── */}
      <div className="board-cell span-4" data-home-reveal>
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
      </div>

      {/* ── today's garden, tendable from Home ───────────────────────── */}
      <div className="board-cell span-8" data-home-reveal>
        <Card>
          <SectionHeading
            title="Today in your garden"
            hint="Tend habits right here — each one blooms and earns XP."
            action={<Link className="btn ghost" href="/today">Open Today →</Link>}
          />
          <GardenTree habits={state.habits} doneIds={day.doneHabits} />
          <HabitTiles
            habits={state.habits}
            doneIds={day.doneHabits}
            consistency={consistency}
            onToggle={(h) => toggleHabit(h.id, h.xp)}
            popId={popId}
          />
          <label className="small" htmlFor="home-focus">Daily focus</label>
          <input
            id="home-focus"
            type="text"
            value={day.focus ?? ""}
            placeholder="Today, I want to…"
            onChange={(e) => patchDay(todayKey, (d) => { d.focus = e.target.value; })}
          />
        </Card>
      </div>

      {/* ── water + check-in, interactive ────────────────────────────── */}
        <div className="board-cell span-6 pair" data-home-reveal>
          <Card>
            <SectionHeading
              title="Water"
              hint={`${day.water} of ${state.settings.waterGoal} glasses — every sip counts.`}
            />
            <WaterGlass
              water={day.water}
              goal={state.settings.waterGoal}
              onAdd={() => { setWaterNonce((n) => n + 1); patchDay(todayKey, (d) => { d.water = d.water + 1; }); }}
              onRemove={() => { setWaterNonce((n) => n + 1); patchDay(todayKey, (d) => { d.water = Math.max(0, d.water - 1); }); }}
            />
          </Card>
        </div>

        <div className="board-cell span-6 pair" data-home-reveal>
          <Card>
            <SectionHeading
              title="Check in"
              hint={
                day.sleepMinutes
                  ? `Slept ${Math.floor(day.sleepMinutes / 60)}h ${day.sleepMinutes % 60 ? `${day.sleepMinutes % 60}m` : ""} last night.`
                  : "Five seconds, honestly."
              }
            />
            <MoodCheckin
              day={day}
              history={moodHistory}
              onMood={(mood) => patchDay(todayKey, (d) => { d.mood = mood; })}
              onEnergy={(energy) => patchDay(todayKey, (d) => { d.energy = energy; })}
            />
          </Card>
        </div>

      {/* ── week strip ───────────────────────────────────────────────── */}
      <div className="board-cell span-12" data-home-reveal>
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
      </div>

      {/* ── growth / life / journal snapshots ────────────────────────── */}
      <div className="grid3 board-cell span-12">
        <div data-home-reveal>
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
        </div>
        <div data-home-reveal>
          <Link href="/life" className="card widget">
            <div className="widget-label">Life · this month</div>
            <div className="widget-big">{inr(monthSaved)} <span style={{ fontSize: 15, color: "var(--muted)" }}>saved</span></div>
            <div className="widget-sub">{inr(monthOut)} spent so far this month</div>
          </Link>
        </div>
        <div data-home-reveal>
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
        </div>
      </div>
      </div>
    </div>
  );
}
