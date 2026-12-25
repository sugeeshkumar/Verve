"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Scene from "@/components/Scene";
import {
  THEMES, addDays, emptyDay, fromKey, greetingForHour, levelFor, load,
  plannerDate, save, themeForHour, toKey, totalXp, uid,
  type DayEntry, type PlannerState, type ThemeId,
} from "@/lib/store";

type Tab = "today" | "week" | "life" | "vibe";
const MOODS = ["😞", "😐", "🙂", "😊", "🤩"];
const FLOWERS = ["🌷", "🌼", "🌸", "🌻", "🪻", "🌺", "🌹", "🪷", "🌾", "🍀"];

const fmtDate = (key: string) =>
  fromKey(key).toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long",
  });

export default function Home() {
  const [state, setState] = useState<PlannerState | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [selected, setSelected] = useState<string>(() => plannerDate());
  const [now, setNow] = useState(() => new Date());
  const [breathing, setBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState("breathe in");

  // load once (localStorage only exists in the browser), then save on change
  useEffect(() => { setState(load()); }, []);
  useEffect(() => { if (state) save(state); }, [state]);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!breathing) return;
    const phases = ["breathe in", "hold", "breathe out", "rest"];
    let i = 0;
    setBreathPhase(phases[0]);
    const t = setInterval(() => { i = (i + 1) % 4; setBreathPhase(phases[i]); }, 4000);
    return () => clearInterval(t);
  }, [breathing]);

  const todayKey = plannerDate(now);

  const derived = useMemo(() => {
    if (!state) return null;
    const hour = state.settings.previewHour ?? now.getHours();
    const theme: ThemeId =
      state.settings.themeMode === "fixed"
        ? state.settings.fixedTheme
        : themeForHour(hour);
    const xp = totalXp(state);
    // streak: consecutive days (ending today or yesterday) with ≥1 habit done
    let streak = 0;
    let cursor = (state.days[todayKey]?.doneHabits.length ?? 0) > 0
      ? todayKey : addDays(todayKey, -1);
    while ((state.days[cursor]?.doneHabits.length ?? 0) > 0) {
      streak++; cursor = addDays(cursor, -1);
    }
    return { hour, theme, xp, level: levelFor(xp), streak };
  }, [state, now, todayKey]);

  if (!state || !derived) {
    return <main className="app" style={{ paddingTop: 80, textAlign: "center" }}>🌱</main>;
  }

  const day: DayEntry = state.days[selected] ?? emptyDay();
  const isToday = selected === todayKey;
  const doneCount = day.doneHabits.length;
  const allDone = state.habits.length > 0 && doneCount >= state.habits.length;

  const patch = (fn: (s: PlannerState) => PlannerState) =>
    setState((s) => (s ? fn(structuredClone(s)) : s));

  const patchDay = (fn: (d: DayEntry) => void) =>
    patch((s) => {
      const d = s.days[selected] ?? emptyDay();
      fn(d);
      s.days[selected] = d;
      return s;
    });

  const toggleHabit = (id: string) =>
    patchDay((d) => {
      d.doneHabits = d.doneHabits.includes(id)
        ? d.doneHabits.filter((x) => x !== id)
        : [...d.doneHabits, id];
    });

  const setWater = (n: number) =>
    patchDay((d) => { d.water = d.water === n ? n - 1 : n; });

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cozy-planner-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = (file: File) => {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        if (parsed.version === 1 && parsed.settings && parsed.days) {
          setState(parsed as PlannerState);
          alert("Backup restored 🌷");
        } else alert("That file doesn't look like a Cozy Planner backup.");
      } catch { alert("Could not read that file."); }
    });
  };

  return (
    <div data-theme={derived.theme}>
      <main className="app">
        {/* ── hero ─────────────────────────────────────────────────────── */}
        <header className="hero">
          <AnimatePresence mode="wait">
            <Scene key={derived.theme} theme={derived.theme} />
          </AnimatePresence>
          <div className="hero-text">
            <div className="date">{fmtDate(selected)}</div>
            <h1>{greetingForHour(derived.hour)}, {state.settings.name}</h1>
            <div className="sub">
              {allDone
                ? "Every star is shining. All done ✨"
                : doneCount > 0
                  ? "Your garden is growing 🌷"
                  : "my planner changes with my day 🌷"}
            </div>
            <div className="hero-meta">
              <span className="pill">🌿 {derived.level.current.name}</span>
              <span className="pill">⭐ {derived.xp} XP</span>
              <span className="pill">🔥 {derived.streak} day streak</span>
              <span className="pill">✅ {doneCount}/{state.habits.length} today</span>
            </div>
            <div className="xpbar"><div style={{ width: `${derived.level.progress * 100}%` }} /></div>
            <div className="sub" style={{ fontSize: 13, marginTop: 6 }}>
              {derived.level.next
                ? `${derived.level.next.xp - derived.xp} XP to ${derived.level.next.name}`
                : "Highest level reached 🌳"}
            </div>
          </div>
        </header>

        {!isToday && tab === "today" && (
          <div className="banner">
            <span>You're looking at {fmtDate(selected)}</span>
            <button className="btn ghost" onClick={() => setSelected(todayKey)}>Back to today</button>
          </div>
        )}

        {/* ── TODAY ────────────────────────────────────────────────────── */}
        {tab === "today" && (
          <>
            <section className="card">
              <h2>Watering my garden</h2>
              <p className="hint">Every habit you finish grows a flower and earns XP.</p>
              <div className="garden" aria-hidden="true">
                {state.habits.map((h, i) => {
                  const done = day.doneHabits.includes(h.id);
                  return (
                    <motion.span
                      key={h.id}
                      className={done ? "flower" : "flower seed"}
                      animate={done ? { scale: [0.4, 1.25, 1], rotate: [0, -6, 0] } : { scale: 1 }}
                      transition={{ duration: 0.55, ease: "easeOut" }}
                    >
                      {done ? FLOWERS[i % FLOWERS.length] : "🌱"}
                    </motion.span>
                  );
                })}
              </div>
              <div style={{ height: 14 }} />
              {state.habits.map((h) => {
                const done = day.doneHabits.includes(h.id);
                return (
                  <button key={h.id} className={done ? "habit done" : "habit"} onClick={() => toggleHabit(h.id)}>
                    <span className="icon">{h.icon}</span>
                    <span className="name">{h.name}</span>
                    <span className="xp">+{h.xp} XP</span>
                    <span className="tick">{done ? "✓" : ""}</span>
                  </button>
                );
              })}
              {state.habits.length === 0 && (
                <p className="empty">No habits yet — add some in Pick your vibe 🌿</p>
              )}
            </section>

            <div className="grid2">
              <section className="card">
                <h2>Drink water</h2>
                <p className="hint">Every sip → one tap 💧 {day.water} of {state.settings.waterGoal} glasses</p>
                <div className="glasses">
                  {Array.from({ length: state.settings.waterGoal }).map((_, i) => (
                    <button key={i} className="glass" aria-label={`Glass ${i + 1}`} onClick={() => setWater(i + 1)}>
                      <span className="fill" style={{ height: day.water > i ? "88%" : "0%" }} />
                    </button>
                  ))}
                </div>
              </section>

              <section className="card">
                <h2>Check in</h2>
                <p className="hint">How's the mood, how's the energy?</p>
                <div className="faces">
                  {MOODS.map((m, i) => (
                    <button key={m} className={day.mood === i + 1 ? "face sel" : "face"}
                      onClick={() => patchDay((d) => { d.mood = i + 1; })}>{m}</button>
                  ))}
                </div>
                <label className="small">Energy</label>
                <div className="dots">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} aria-label={`Energy ${n}`}
                      className={(day.energy ?? 0) >= n ? "dot on" : "dot"}
                      onClick={() => patchDay((d) => { d.energy = n; })} />
                  ))}
                </div>
                <label className="small">Sleep last night</label>
                <div className="row spread">
                  <button className="btn ghost" onClick={() => patchDay((d) => { d.sleepMinutes = Math.max(0, (d.sleepMinutes ?? 420) - 30); })}>− 30m</button>
                  <strong style={{ fontFamily: "var(--serif)", fontSize: 20 }}>
                    {day.sleepMinutes == null ? "—" : `${Math.floor(day.sleepMinutes / 60)}h ${day.sleepMinutes % 60 ? `${day.sleepMinutes % 60}m` : ""}`}
                  </strong>
                  <button className="btn ghost" onClick={() => patchDay((d) => { d.sleepMinutes = (d.sleepMinutes ?? 420) + 30; })}>+ 30m</button>
                </div>
              </section>
            </div>

            <section className="card">
              <h2>How are you, really? 🌙</h2>
              <p className="hint">Three good things, then whatever's on your mind.</p>
              {day.goodThings.map((g, i) => (
                <div className="good" key={i}>
                  <span className="n">{i + 1}</span>
                  <input type="text" value={g} placeholder={["morning light", "a small win", "someone kind"][i]}
                    onChange={(e) => patchDay((d) => { d.goodThings[i] = e.target.value; })} />
                </div>
              ))}
              <label className="small">🪶 On your mind</label>
              <textarea value={day.journal} placeholder="Today felt…"
                onChange={(e) => patchDay((d) => { d.journal = e.target.value; })} />
              <div className="saved">Saves as you type ✓</div>
            </section>

            <section className="card">
              <h2>Breathe</h2>
              <p className="hint">Four counts in, hold, out, rest. A minute is plenty.</p>
              <div className="breath-wrap">
                <motion.div className="breath"
                  animate={breathing
                    ? { scale: breathPhase === "breathe in" || breathPhase === "hold" ? 1.35 : 1 }
                    : { scale: 1 }}
                  transition={{ duration: 4, ease: "easeInOut" }}>
                  {breathing ? breathPhase : "ready?"}
                </motion.div>
              </div>
              <div style={{ textAlign: "center", marginTop: 14 }}>
                <button className="btn" onClick={() => setBreathing((b) => !b)}>
                  {breathing ? "Stop" : "Start breathing"}
                </button>
              </div>
            </section>
          </>
        )}

        {/* ── WEEK ─────────────────────────────────────────────────────── */}
        {tab === "week" && (
          <WeekView state={state} todayKey={todayKey} selected={selected}
            onPick={(k) => { setSelected(k); setTab("today"); }} />
        )}

        {/* ── LIFE ─────────────────────────────────────────────────────── */}
        {tab === "life" && <LifeView state={state} patch={patch} todayKey={todayKey} />}

        {/* ── VIBE / SETTINGS ──────────────────────────────────────────── */}
        {tab === "vibe" && (
          <SettingsView state={state} patch={patch}
            onExport={exportData} onImport={importData} />
        )}
      </main>

      <nav className="tabs">
        {([["today", "🌷 Today"], ["week", "🗓️ Week"], ["life", "🌿 Life"], ["vibe", "🎨 Vibe"]] as [Tab, string][]).map(([t, label]) => (
          <button key={t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{label}</button>
        ))}
      </nav>
    </div>
  );
}

/* ───────────────────────── Week + mood calendar ───────────────────────── */

function WeekView({ state, todayKey, selected, onPick }: {
  state: PlannerState; todayKey: string; selected: string; onPick: (k: string) => void;
}) {
  const monday = useMemo(() => {
    const d = fromKey(todayKey);
    const offset = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - offset);
    return toKey(d);
  }, [todayKey]);

  const monthStart = todayKey.slice(0, 8) + "01";
  const first = fromKey(monthStart);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const leadBlanks = (first.getDay() + 6) % 7;

  return (
    <>
      <section className="card">
        <h2>Your week</h2>
        <p className="hint">Tap a day to open it. The bar is habits done.</p>
        <div className="week">
          {Array.from({ length: 7 }).map((_, i) => {
            const key = addDays(monday, i);
            const d = state.days[key];
            const pct = state.habits.length
              ? ((d?.doneHabits.length ?? 0) / state.habits.length) * 100 : 0;
            return (
              <button key={key}
                className={`daycell${key === todayKey ? " today" : ""}${key === selected ? " sel" : ""}`}
                onClick={() => onPick(key)}>
                <div className="dow">{fromKey(key).toLocaleDateString("en-IN", { weekday: "short" })}</div>
                <div className="dnum">{fromKey(key).getDate()}</div>
                <div className="face-sm">{d?.mood ? MOODS[d.mood - 1] : "·"}</div>
                <div className="bar"><div style={{ width: `${pct}%` }} /></div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>Mood calendar</h2>
        <p className="hint">
          {first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </p>
        <div className="moodcal">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div key={i} className="mc empty"><span className="num" style={{ fontWeight: 700 }}>{d}</span></div>
          ))}
          {Array.from({ length: leadBlanks }).map((_, i) => <div key={`b${i}`} className="mc empty" />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const key = `${monthStart.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
            const mood = state.days[key]?.mood;
            return (
              <div key={key} className="mc" title={key}>
                {mood ? MOODS[mood - 1] : <span className="num">{i + 1}</span>}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

/* ───────────────────────── Goals · Books · Money ───────────────────────── */

function LifeView({ state, patch, todayKey }: {
  state: PlannerState;
  patch: (fn: (s: PlannerState) => PlannerState) => void;
  todayKey: string;
}) {
  const [goalTitle, setGoalTitle] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const [moneyLabel, setMoneyLabel] = useState("");
  const [moneyAmount, setMoneyAmount] = useState("");
  const [moneyType, setMoneyType] = useState<"in" | "out" | "save">("out");
  const milestoneRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const totals = useMemo(() => {
    const t = { in: 0, out: 0, save: 0 };
    for (const m of state.money) t[m.type] += m.amount;
    return t;
  }, [state.money]);

  const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

  return (
    <>
      <section className="card">
        <h2>Planning 2027, softly ❄️</h2>
        <p className="hint">Where you're headed — {state.goals.length} active goal{state.goals.length === 1 ? "" : "s"}.</p>
        {state.goals.length === 0 && <p className="empty">No goals yet. One gentle goal is enough to start 🌱</p>}
        {state.goals.map((g) => (
          <div key={g.id} className="item" style={{ alignItems: "flex-start" }}>
            <div className="grow">
              <div className="title">{g.title}</div>
              {g.target && <div className="meta">by {g.target}</div>}
              {g.milestones.map((m) => (
                <button key={m.id} className={m.done ? "milestone done" : "milestone"}
                  onClick={() => patch((s) => {
                    const goal = s.goals.find((x) => x.id === g.id)!;
                    const ms = goal.milestones.find((x) => x.id === m.id)!;
                    ms.done = !ms.done;
                    return s;
                  })}>
                  <span className="box">{m.done ? "✓" : ""}</span>{m.title}
                </button>
              ))}
              <div className="addrow">
                <input type="text" placeholder="Add a milestone…"
                  ref={(el) => { milestoneRefs.current[g.id] = el; }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    const v = (e.target as HTMLInputElement).value.trim();
                    if (!v) return;
                    patch((s) => {
                      s.goals.find((x) => x.id === g.id)!.milestones.push({ id: uid(), title: v, done: false });
                      return s;
                    });
                    (e.target as HTMLInputElement).value = "";
                  }} />
              </div>
            </div>
            <button className="iconbtn" aria-label="Delete goal"
              onClick={() => patch((s) => { s.goals = s.goals.filter((x) => x.id !== g.id); return s; })}>✕</button>
          </div>
        ))}
        <div className="addrow">
          <input type="text" value={goalTitle} placeholder="New goal, e.g. Solo trip somewhere 🌏"
            onChange={(e) => setGoalTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("add-goal")?.click(); }} />
          <button id="add-goal" className="btn" onClick={() => {
            if (!goalTitle.trim()) return;
            patch((s) => { s.goals.push({ id: uid(), title: goalTitle.trim(), target: "", milestones: [] }); return s; });
            setGoalTitle("");
          }}>Add</button>
        </div>
      </section>

      <section className="card">
        <h2>Books 📚</h2>
        <p className="hint">Tap the tag to move a book along: want → reading → finished.</p>
        {state.books.length === 0 && <p className="empty">Nothing on the shelf yet.</p>}
        {state.books.map((b) => (
          <div key={b.id} className="item">
            <div className="grow">
              <div className="title">{b.title}</div>
              {b.author && <div className="meta">{b.author}</div>}
            </div>
            <button className="tag" onClick={() => patch((s) => {
              const book = s.books.find((x) => x.id === b.id)!;
              book.status = book.status === "want" ? "reading" : book.status === "reading" ? "finished" : "want";
              return s;
            })}>{b.status}</button>
            <button className="iconbtn" aria-label="Delete book"
              onClick={() => patch((s) => { s.books = s.books.filter((x) => x.id !== b.id); return s; })}>✕</button>
          </div>
        ))}
        <div className="addrow">
          <input type="text" value={bookTitle} placeholder="Book title"
            onChange={(e) => setBookTitle(e.target.value)} />
          <button className="btn" onClick={() => {
            if (!bookTitle.trim()) return;
            patch((s) => { s.books.push({ id: uid(), title: bookTitle.trim(), author: "", status: "want" }); return s; });
            setBookTitle("");
          }}>Add</button>
        </div>
      </section>

      <section className="card">
        <h2>Money 🪙</h2>
        <p className="hint">In {inr(totals.in)} · Out {inr(totals.out)} · Saved {inr(totals.save)}</p>
        {state.money.slice(-8).reverse().map((m) => (
          <div key={m.id} className="item">
            <div className="grow">
              <div className="title">{m.label}</div>
              <div className="meta">{m.date} · {m.type}</div>
            </div>
            <strong>{m.type === "out" ? "−" : "+"}{inr(m.amount)}</strong>
            <button className="iconbtn" aria-label="Delete entry"
              onClick={() => patch((s) => { s.money = s.money.filter((x) => x.id !== m.id); return s; })}>✕</button>
          </div>
        ))}
        {state.money.length === 0 && <p className="empty">No entries yet — keep it light, this is a nudge, not accounting.</p>}
        <div className="addrow">
          <input type="text" value={moneyLabel} placeholder="What was it?"
            onChange={(e) => setMoneyLabel(e.target.value)} />
          <input type="number" value={moneyAmount} placeholder="₹" style={{ maxWidth: 110 }}
            onChange={(e) => setMoneyAmount(e.target.value)} />
          <select value={moneyType} style={{ maxWidth: 110 }}
            onChange={(e) => setMoneyType(e.target.value as typeof moneyType)}>
            <option value="out">Out</option>
            <option value="in">In</option>
            <option value="save">Save</option>
          </select>
          <button className="btn" onClick={() => {
            const amt = Number(moneyAmount);
            if (!moneyLabel.trim() || !amt) return;
            patch((s) => {
              s.money.push({ id: uid(), date: todayKey, label: moneyLabel.trim(), amount: amt, type: moneyType });
              return s;
            });
            setMoneyLabel(""); setMoneyAmount("");
          }}>Add</button>
        </div>
      </section>
    </>
  );
}

/* ───────────────────────── Pick your vibe / settings ───────────────────────── */

const SWATCH: Record<ThemeId, string> = {
  meadow: "linear-gradient(#aee3f5, #8fce8f)",
  coral: "linear-gradient(#3aa6c9, #14506e)",
  koi: "linear-gradient(#f7c98b, #2e6f63)",
  night: "linear-gradient(#0b1026, #26315e)",
  christmas: "linear-gradient(#1c2b4a, #8a5a44)",
};

function SettingsView({ state, patch, onExport, onImport }: {
  state: PlannerState;
  patch: (fn: (s: PlannerState) => PlannerState) => void;
  onExport: () => void;
  onImport: (f: File) => void;
}) {
  const [newHabit, setNewHabit] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const s = state.settings;

  return (
    <>
      <section className="card">
        <h2>Pick your vibe</h2>
        <p className="hint">Auto follows your day — meadow morning, coral midday, koi evening, night sky after dark. Or pin one.</p>
        <div className="seg" style={{ marginBottom: 16 }}>
          <button className={s.themeMode === "auto" ? "sel" : ""}
            onClick={() => patch((st) => { st.settings.themeMode = "auto"; return st; })}>🌗 Changes with my day</button>
          <button className={s.themeMode === "fixed" ? "sel" : ""}
            onClick={() => patch((st) => { st.settings.themeMode = "fixed"; return st; })}>📌 Always this one</button>
        </div>
        <div className="vibes">
          {THEMES.map((t) => (
            <button key={t.id} className={s.fixedTheme === t.id && s.themeMode === "fixed" ? "vibe sel" : "vibe"}
              onClick={() => patch((st) => {
                st.settings.fixedTheme = t.id;
                st.settings.themeMode = "fixed";
                return st;
              })}>
              <div className="swatch" style={{ background: SWATCH[t.id] }} />
              <div className="vname">{t.name}</div>
              <div className="vhint">{t.hint}</div>
            </button>
          ))}
        </div>
        <label className="small">Preview a time of day (for auto mode)</label>
        <select value={s.previewHour ?? ""}
          onChange={(e) => patch((st) => {
            st.settings.previewHour = e.target.value === "" ? null : Number(e.target.value);
            if (e.target.value !== "") st.settings.themeMode = "auto";
            return st;
          })}>
          <option value="">Real time</option>
          <option value="8">8:10 am — morning</option>
          <option value="13">1:30 pm — afternoon</option>
          <option value="18">6:40 pm — evening</option>
          <option value="23">11:10 pm — night</option>
        </select>
      </section>

      <section className="card">
        <h2>Your habits</h2>
        <p className="hint">Rename, remove, or add your own. XP is fixed at 10 for new habits.</p>
        {state.habits.map((h) => (
          <div key={h.id} className="item">
            <span style={{ fontSize: 20 }}>{h.icon}</span>
            <input type="text" value={h.name} style={{ flex: 1 }}
              onChange={(e) => patch((st) => {
                st.habits.find((x) => x.id === h.id)!.name = e.target.value;
                return st;
              })} />
            <span className="meta">+{h.xp} XP</span>
            <button className="iconbtn" aria-label="Delete habit"
              onClick={() => patch((st) => { st.habits = st.habits.filter((x) => x.id !== h.id); return st; })}>✕</button>
          </div>
        ))}
        <div className="addrow">
          <input type="text" value={newHabit} placeholder="New habit, e.g. Skincare AM"
            onChange={(e) => setNewHabit(e.target.value)} />
          <button className="btn" onClick={() => {
            if (!newHabit.trim()) return;
            patch((st) => {
              st.habits.push({ id: uid(), name: newHabit.trim(), icon: "🌱", xp: 10 });
              return st;
            });
            setNewHabit("");
          }}>Add</button>
        </div>
      </section>

      <section className="card">
        <h2>About you</h2>
        <label className="small">Your name (for the greeting)</label>
        <input type="text" value={s.name}
          onChange={(e) => patch((st) => { st.settings.name = e.target.value; return st; })} />
        <label className="small">Water goal (glasses a day)</label>
        <select value={s.waterGoal}
          onChange={(e) => patch((st) => { st.settings.waterGoal = Number(e.target.value); return st; })}>
          {[4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} glasses</option>)}
        </select>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="hint">
          Everything lives only in this browser (local-first) — nothing is sent anywhere.
          Export a backup now and then; import restores it on any device.
        </p>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button className="btn" onClick={onExport}>⬇️ Export backup</button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>⬆️ Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); }} />
          <button className="btn danger" onClick={() => {
            if (confirm("Erase everything and start fresh? Export a backup first if unsure.")) {
              localStorage.removeItem("cozy-planner-v1");
              location.reload();
            }
          }}>Start fresh</button>
        </div>
      </section>
    </>
  );
}
