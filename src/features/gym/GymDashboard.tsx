"use client";

// GymDashboard — /gym home, simplified for a newbie (SetGraph-style):
// 2D front/back recovery body map (red after a session, fading over
// ~3 days), today's workout with one big Start button, and quick
// log / cardio tucked into a secondary "Quick log" section.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid, type GymSessionEntry } from "@/lib/store";
import {
  GROUP_LABEL, MUSCLE_GROUPS, dayScore, entrySummary, groupsForExercise,
  nextMuscle, parseQuickLog, removeEntryAt, removeMatchingEntry,
  restoreEntry, routineEntriesToday, routineExerciseDone, setsLeftCopy,
  setsLeftToday, setsOnDay, weekDayLabels, weeklySets,
  type MuscleGroup, type RemovedEntry,
} from "./muscles";
import { muscleRecovery, unassignedExercises } from "./body";
import BodyMap from "./BodyMap";
import { streaks } from "./progress";
import { nextInRotation, routineForWeekday, seedStarterPlan, seedSugeeshPlan } from "./library";
import { lastCompletedSession, startFreestyleSession, startRepeatLastSession, startSessionFromRoutine } from "./session";
import { fmtWeight } from "./units";
import {
  CARDIO_KINDS, cardioMinutesOnDay, cardioSummary,
  parseCardioQuick, removeCardio, restoreCardio, weeklyCardio,
} from "./cardio";
import EntryEditor from "./EntryEditor";
import { editEntrySets } from "./muscles";


export default function GymDashboard() {
  const { state, patch, todayKey } = usePlanner();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const gym = state.gym;
  const unit = gym.settings.units;

  const [shownScore, setShownScore] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".gym-hero h1", { opacity: 0, y: 26, duration: 0.7 })
        .from(".gym-hero .gym-sub", { opacity: 0, y: 14, duration: 0.5 }, "-=0.45")
        .from(".gym-score", { opacity: 0, scale: 0.8, duration: 0.55, ease: "back.out(1.8)" }, "-=0.4")
        .from(".gym-bodymap", {
          opacity: 0, y: 24, scale: 0.98, duration: 0.8,
          clearProps: "transform,opacity",
        }, "-=0.35")
        .from("[data-gym-reveal]:not(.gym-hero)", {
          opacity: 0, y: 10, duration: 0.45, stagger: 0.04,
          clearProps: "transform,opacity",
        }, "-=0.55");
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const latestWeight = [...gym.bodyWeight].sort((a, b) => b.date.localeCompare(a.date))[0];

  const sets = useMemo(() => weeklySets(gym.sessions, todayKey, gym.customExercises), [gym.sessions, todayKey]);
  const recovery = useMemo(
    () => muscleRecovery(gym.sessions, todayKey, gym.customExercises, gym.cardio),
    [gym.sessions, gym.customExercises, gym.cardio, todayKey]);
  const unassigned = useMemo(
    () => unassignedExercises(gym.sessions, gym.customExercises),
    [gym.sessions, gym.customExercises]);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const next = nextMuscle(sets);
  const week = useMemo(
    () => weekDayLabels(gym.sessions, gym.routines, todayKey, gym.customExercises),
    [gym.sessions, gym.routines, gym.customExercises, todayKey]);
  const today = state.days[todayKey];
  const score = dayScore({
    setsToday: setsOnDay(gym.sessions, todayKey),
    water: today?.water ?? 0, waterGoal: state.settings.waterGoal,
    sleepMinutes: today?.sleepMinutes ?? null,
    habitsDone: today?.doneHabits.length ?? 0, habitsTotal: state.habits.length,
    cardioMinutes: cardioMinutesOnDay(gym.cardio, todayKey),
  });
  const weekTotal = Math.round(Object.values(sets).reduce((a, b) => a + b, 0));
  const gymStreaks = streaks(gym.sessions, todayKey, gym.cardio, gym.weekPlan);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShownScore(score);
      return;
    }
    const obj = { v: shownScore };
    const tween = gsap.to(obj, {
      v: score, duration: 1.1, ease: "power2.out",
      onUpdate: () => setShownScore(Math.round(obj.v)),
    });
    return () => { tween.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score]);

  const [quick, setQuick] = useState("");
  const [quickMsg, setQuickMsg] = useState<string | null>(null);
  const [pulse, setPulse] = useState<MuscleGroup | null>(null);
  // Last log/delete, for the Undo affordance next to the message.
  const [undo, setUndo] = useState<
    | { kind: "logged"; sessionId: string; entry: GymSessionEntry }
    | { kind: "deleted"; removed: RemovedEntry }
    | { kind: "cardio"; id: string }
    | { kind: "cardioDeleted"; removed: { entry: import("@/lib/store").GymCardio; index: number } }
    | { kind: "edited"; sessionId: string; entryIndex: number; previous: GymSessionEntry }
    | null
  >(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [cardioForm, setCardioForm] = useState({ kind: "treadmill", minutes: "", km: "", kcal: "" });

  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const cardio = parseCardioQuick(quick);
    if (cardio) {
      const id = uid();
      patch((s) => { s.gym.cardio.push({ id, date: todayKey, ...cardio }); return s; });
      setQuick("");
      setUndo({ kind: "cardio", id });
      setQuickMsg(`Logged ${cardio.label} ${cardioSummary({ id, date: todayKey, ...cardio })} — engine work counts.`);
      if (cardio.kind !== "swimming" && cardio.kind !== "custom")
        setPulse("legs");
      return;
    }
    const parsed = parseQuickLog(quick, unit);
    if (!parsed) {
      setQuickMsg("Try: leg press 150 x 12 x 3 — or cardio: treadmill 20 min, cycle 30 min 8 km.");
      setUndo(null);
      return;
    }
    const existing = gym.sessions.find((x) => x.date === todayKey && x.title === "Quick log");
    const sessionId = existing?.id ?? uid();
    const entry: GymSessionEntry = {
      exercise: parsed.exercise,
      sets: Array.from({ length: parsed.sets }, () => ({
        reps: parsed.reps, weightKg: parsed.weightKg, done: true,
      })),
    };
    patch((s) => {
      let session = s.gym.sessions.find((x) => x.id === sessionId);
      if (!session) {
        session = { id: sessionId, date: todayKey, title: "Quick log", entries: [] };
        s.gym.sessions.push(session);
      }
      session.entries.push(entry);
      return s;
    });
    setQuick("");
    setUndo({ kind: "logged", sessionId, entry });
    const primary = groupsForExercise(parsed.exercise, gym.customExercises)[0] ?? parsed.groups[0];
    setQuickMsg(primary
      ? `Logged ${parsed.exercise} ${entrySummary(entry, unit)} — ${GROUP_LABEL[primary].toLowerCase()} lit.`
      : `Logged ${parsed.exercise} ${entrySummary(entry, unit)}. (No muscle group matched that name yet.)`);
    if (primary) { setPulse(primary); setSelectedMuscle(primary); }
  };

  const deleteEntry = (sessionId: string, entryIndex: number) => {
    const { removed } = removeEntryAt(gym.sessions, sessionId, entryIndex);
    if (!removed) return;
    patch((s) => {
      s.gym.sessions = removeEntryAt(s.gym.sessions, sessionId, entryIndex).sessions;
      return s;
    });
    setUndo({ kind: "deleted", removed });
    setQuickMsg(`Deleted ${removed.entry.exercise} ${entrySummary(removed.entry, unit)}.`);
  };

  const doUndo = () => {
    if (!undo) return;
    if (undo.kind === "cardio") {
      patch((s) => { s.gym.cardio = s.gym.cardio.filter((c) => c.id !== undo.id); return s; });
      setQuickMsg("Removed cardio entry.");
    } else if (undo.kind === "cardioDeleted") {
      patch((s) => { s.gym.cardio = restoreCardio(s.gym.cardio, undo.removed); return s; });
      setQuickMsg("Restored cardio entry.");
    } else if (undo.kind === "edited") {
      patch((s) => {
        s.gym.sessions = editEntrySets(s.gym.sessions, undo.sessionId, undo.entryIndex, undo.previous.sets).sessions;
        return s;
      });
      setQuickMsg("Sets restored to previous numbers.");
    } else
    if (undo.kind === "logged") {
      patch((s) => {
        s.gym.sessions = removeMatchingEntry(s.gym.sessions, undo.sessionId, undo.entry).sessions;
        return s;
      });
      setQuickMsg(`Removed ${undo.entry.exercise} ${entrySummary(undo.entry, unit)}.`);
    } else {
      patch((s) => {
        s.gym.sessions = restoreEntry(s.gym.sessions, undo.removed);
        return s;
      });
      setQuickMsg(`Restored ${undo.removed.entry.exercise} ${entrySummary(undo.removed.entry, unit)}.`);
    }
    setUndo(null);
  };

  useEffect(() => {
    try {
      const lit = sessionStorage.getItem("verve-gym-lit");
      if (lit) {
        sessionStorage.removeItem("verve-gym-lit");
        setPulse(lit as MuscleGroup);
      }
    } catch { /* ignore */ }
  }, []);

  const startRoutine = (routineId: string) => {
    if (gym.activeSession) { router.push("/gym/session"); return; }
    patch((s) => {
      const r = s.gym.routines.find((x) => x.id === routineId);
      if (r) startSessionFromRoutine(s.gym, r, todayKey, Date.now(), uid);
      return s;
    });
    router.push("/gym/session");
  };
  const startFreestyle = () => {
    if (!gym.activeSession)
      patch((s) => { startFreestyleSession(s.gym, todayKey, Date.now(), uid); return s; });
    router.push("/gym/session");
  };

  const submitCardio = (e: React.FormEvent) => {
    e.preventDefault();
    const minutes = Math.round(parseFloat(cardioForm.minutes));
    if (!(minutes >= 1 && minutes <= 1440)) { setQuickMsg("Cardio needs minutes, e.g. 20."); return; }
    const kind = CARDIO_KINDS.find((k) => k.key === cardioForm.kind) ?? CARDIO_KINDS[0];
    const km = parseFloat(cardioForm.km), kcal = parseFloat(cardioForm.kcal);
    const entry = {
      id: uid(), date: todayKey, kind: kind.key, label: kind.label, minutes,
      ...(km > 0 ? { distanceKm: Math.round(km * 100) / 100 } : {}),
      ...(kcal > 0 ? { calories: Math.round(kcal) } : {}),
    };
    patch((s) => { s.gym.cardio.push(entry); return s; });
    setCardioForm({ ...cardioForm, minutes: "", km: "", kcal: "" });
    setUndo({ kind: "cardio", id: entry.id });
    setQuickMsg(`Logged ${kind.label} ${cardioSummary(entry)} — engine work counts.`);
    if (kind.leg) setPulse("legs");
  };
  const todaysCardio = gym.cardio.filter((c) => c.date === todayKey);
  const weekCardio = weeklyCardio(gym.cardio, todayKey);

  const todaysEntries = gym.sessions
    .filter((s) => s.date === todayKey)
    .flatMap((s) => s.entries.map((entry, entryIndex) => ({
      sessionId: s.id, sessionTitle: s.title, entry, entryIndex,
    })));

  const addMyPlan = () =>
    patch((s) => { seedSugeeshPlan(s.gym, uid); return s; });
  const addStarters = () =>
    patch((s) => { seedStarterPlan(s.gym, uid); return s; });
  const startBlankRoutine = () => {
    const id = uid();
    patch((s) => {
      s.gym.routines.push({ id, name: "My workout", exercises: [] });
      if (!s.gym.rotationNextId) s.gym.rotationNextId = id;
      return s;
    });
    router.push("/gym/plan");
  };
  const lastWorkout = lastCompletedSession(gym.sessions);
  const repeatLast = () => {
    if (gym.activeSession) { router.push("/gym/session"); return; }
    patch((s) => { startRepeatLastSession(s.gym, todayKey, Date.now(), uid); return s; });
    router.push("/gym/session");
  };

  const weekday = (new Date(todayKey + "T12:00:00").getDay() + 6) % 7;
  const todaysRoutine = routineForWeekday(gym, weekday) ?? nextInRotation(gym);
  const routineIsAssigned = Boolean(routineForWeekday(gym, weekday));
  // Checklist ticks/sets count only this routine's own sessions today
  // (+ its active session) — quick log / other workouts don't tick it.
  const routineEntries = todaysRoutine
    ? routineEntriesToday(gym.sessions, gym.activeSession, todaysRoutine.id, todayKey)
    : [];

  return (
    <div ref={rootRef}>
      <div className="gym-hero gym-hero-row" data-gym-reveal>
        <div>
          <p className="gym-kicker">Gym · Today</p>
          <h1>Body</h1>
          <p className="gym-sub">
            {gym.sessions.length === 0
              ? "Train once and the muscles you used turn red."
              : `${weekTotal} sets this week · ${GROUP_LABEL[next]} is freshest to train.`}
          </p>
        </div>
        <div className="gym-score" aria-label={`Day score ${score} of 100`}>
          <b>{shownScore}</b><span>day score</span>
        </div>
      </div>

      <Link className="gym-weight-row" href="/gym/progress" data-gym-reveal>
        <span>🧍 Weight</span>
        <strong>{latestWeight ? fmtWeight(latestWeight.kg, unit) : "Add weigh-in"}</strong>
        <span aria-hidden="true">›</span>
      </Link>

      <BodyMap recovery={recovery} selected={selectedMuscle} pulse={pulse}
        onSelect={setSelectedMuscle} unit={unit} />

      <div className="gym-week" data-gym-reveal aria-label="This week">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => {
          const planned = routineForWeekday(gym, i);
          const label = week[i]
            ?? (planned ? planned.name.replace(/^Day \d+ · /, "") : "Rest");
          return (
            <span key={d}
              className={`${week[i] ? "done" : planned ? "planned" : ""}${i === weekday ? " today" : ""}`}
              aria-current={i === weekday ? "date" : undefined}
              title={`${d}${i === weekday ? " (today)" : ""} — ${label}${week[i] ? " · trained" : planned ? " · planned" : " · rest"}`}>
              {d}
              <span className="gym-week-label" title={label}>{label}</span>
            </span>
          );
        })}
      </div>
      <p className="gym-note gym-week-legend">
        Solid = trained · dashed = planned · bright ring = today
      </p>

      {todaysRoutine && (
        <section className="gym-today-routine" data-gym-reveal aria-label="Today's routine">
          <div className="gym-section-head">
            <div>
              <small>{routineIsAssigned ? "Today" : "Next in rotation"}</small>
              <h2>{todaysRoutine.name}{todaysRoutine.focus ? ` — ${todaysRoutine.focus}` : ""}</h2>
              {(() => {
                const sl = setsLeftToday(todaysRoutine.exercises, routineEntries);
                return (
                  <p className="gym-sets-left" role="status">
                    {setsLeftCopy(sl, todaysRoutine.name)}
                  </p>
                );
              })()}
            </div>
            <Link className="gym-btn ghost" href="/gym/plan">Plan</Link>
          </div>
          <ol>
            {todaysRoutine.exercises.map((e) => {
              const doneToday = routineExerciseDone(e, routineEntries);
              return (
                <li key={e.id} className={doneToday ? "done" : ""}>
                  <span aria-hidden="true">{doneToday ? "✓" : "○"}</span>
                  <span className="gym-plan-main">
                    {e.name}
                    {e.note && <span className="gym-note gym-block">{e.note}</span>}
                  </span>
                  <span className="gym-note">{e.sets} sets{e.reps ? ` × ${e.reps}` : ""}</span>
                </li>
              );
            })}
          </ol>
          <button
            className="gym-btn gym-start-btn"
            onClick={() => startRoutine(todaysRoutine.id)}
          >
            {gym.activeSession
              ? `Resume workout · ${gym.activeSession.title}`
              : `▶ Start ${todaysRoutine.name}`}
          </button>
          <p className="gym-note">
            Tap Start, lift, tick each set done. Weights from last time
            are filled in for you. Ticks count sets logged in this
            workout — quick log and other workouts don't tick it.
          </p>
        </section>
      )}

      {gym.routines.length === 0 && !gym.activeSession && (
        <section className="gym-today-routine gym-setup" data-gym-reveal aria-label="Get started">
          <h2>Pick your split</h2>
          <p className="gym-note">
            Choose once — you can change days and exercises any time in Plan.
            Nothing is added until you tap.
          </p>
          <div className="gym-setup-options">
            <button className="gym-btn gym-start-btn" onClick={addMyPlan}>
              My 6-day plan
              <span>Push 1 · Pull 1 · Leg · Push 2 · Pull 2 · Push 3, Mon–Sat</span>
            </button>
            <button className="gym-btn ghost gym-start-btn" onClick={addStarters}>
              Push · Pull · Legs
              <span>Three simple starter workouts, Mon · Wed · Fri</span>
            </button>
            <button className="gym-btn ghost gym-start-btn" onClick={startBlankRoutine}>
              Start blank
              <span>Build your own workout from scratch in Plan</span>
            </button>
          </div>
        </section>
      )}
      {gym.activeSession && !todaysRoutine && (
        <button className="gym-btn gym-start-btn" data-gym-reveal onClick={() => router.push("/gym/session")}>
          Resume workout · {gym.activeSession.title}
        </button>
      )}
      {!gym.activeSession && lastWorkout && gym.routines.length > 0 && (
        <button className="gym-btn ghost gym-start-btn" data-gym-reveal onClick={repeatLast}>
          ↻ Repeat last workout · {lastWorkout.title} ({lastWorkout.date})
        </button>
      )}
      {!gym.activeSession && (
        <button className="gym-btn ghost gym-start-btn" data-gym-reveal onClick={startFreestyle}>
          Start a blank workout
        </button>
      )}

      <details className="gym-quicklog" data-gym-reveal>
        <summary>Quick log — one exercise or cardio, no session needed</summary>
      <form className="gym-quick" onSubmit={submitQuick}>
        <label className="gym-quick-label" htmlFor="gym-quick-input">Type what you did</label>
        <div className="gym-quick-row">
          <input
            id="gym-quick-input"
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder={unit === "lb" ? "leg press 330 x 12 x 3 (lb)" : "leg press 150 x 12 x 3"}
            autoComplete="off"
            inputMode="text"
          />
          <button className="gym-btn" type="submit">Log</button>
        </div>
        {quickMsg && (
          <p className="gym-note gym-quick-msg" role="status">
            <span>{quickMsg}</span>
            {undo && (
              <button type="button" className="gym-undo" onClick={doUndo}>Undo</button>
            )}
          </p>
        )}
      </form>

      <form className="gym-cardio" onSubmit={submitCardio} aria-label="Log cardio">
        <label className="gym-quick-label" htmlFor="gym-cardio-kind">
          Cardio {weekCardio.minutes > 0 ? `· ${weekCardio.minutes} min this week` : ""}
        </label>
        <div className="gym-cardio-row">
          <select id="gym-cardio-kind" value={cardioForm.kind}
            onChange={(e) => setCardioForm({ ...cardioForm, kind: e.target.value })}>
            {CARDIO_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
          <input inputMode="numeric" placeholder="min" aria-label="Cardio minutes"
            value={cardioForm.minutes}
            onChange={(e) => setCardioForm({ ...cardioForm, minutes: e.target.value })} />
          <input inputMode="decimal" placeholder="km" aria-label="Cardio distance km (optional)"
            value={cardioForm.km}
            onChange={(e) => setCardioForm({ ...cardioForm, km: e.target.value })} />
          <input inputMode="numeric" placeholder="kcal" aria-label="Cardio calories (optional)"
            value={cardioForm.kcal}
            onChange={(e) => setCardioForm({ ...cardioForm, kcal: e.target.value })} />
          <button className="gym-btn" type="submit">Log</button>
        </div>
        {todaysCardio.length > 0 && (
          <ul className="gym-cardio-today">
            {todaysCardio.map((c) => (
              <li key={c.id}>
                <span>🏃 {c.label} · {cardioSummary(c)}</span>
                <button type="button" className="gym-delete"
                  aria-label={`Delete ${c.label} ${cardioSummary(c)}`}
                  onClick={() => {
                    const { removed } = removeCardio(gym.cardio, c.id);
                    if (!removed) return;
                    patch((st) => { st.gym.cardio = removeCardio(st.gym.cardio, c.id).cardio; return st; });
                    setUndo({ kind: "cardioDeleted", removed });
                    setQuickMsg(`Deleted ${c.label} ${cardioSummary(c)}.`);
                  }}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {unassigned.length > 0 && (
        <div className="gym-unassigned" role="status">
          <p>⚠ {unassigned.length} unassigned exercise{unassigned.length === 1 ? "" : "s"} —
            these don&rsquo;t colour the body map yet. Pick the muscle each one trains:</p>
          {unassigned.slice(0, 5).map((name) => (
            <div className="gym-unassigned-row" key={name}>
              <span>{name}</span>
              <select aria-label={`Muscle group for ${name}`} defaultValue=""
                onChange={(e) => {
                  const group = e.target.value as MuscleGroup;
                  if (!group) return;
                  patch((st) => {
                    st.gym.customExercises.push({
                      id: uid(), name, primary: group, secondary: [], equipment: "",
                    });
                    return st;
                  });
                  setQuickMsg(`${name} now counts as ${GROUP_LABEL[group]}.`);
                }}>
                <option value="">Choose muscle…</option>
                {MUSCLE_GROUPS.map((g) => (
                  <option key={g} value={g}>{GROUP_LABEL[g]}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {todaysEntries.length > 0 && (
        <section className="gym-today-log" aria-label="Today's log">
          <h2>Today&rsquo;s log</h2>
          <ul>
            {todaysEntries.map(({ sessionId, sessionTitle, entry, entryIndex }) => (
              <li key={`${sessionId}-${entryIndex}`}>
                <div>
                  <strong>{entry.exercise}</strong>
                  <span className="gym-note">
                    {entrySummary(entry, unit)}
                    {sessionTitle !== "Quick log" ? ` · ${sessionTitle}` : ""}
                  </span>
                </div>
                <span className="gym-today-actions">
                  <button type="button" className="gym-undo"
                    aria-label={`Edit ${entry.exercise} sets`}
                    onClick={() => setEditingKey(editingKey === `${sessionId}-${entryIndex}` ? null : `${sessionId}-${entryIndex}`)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="gym-delete"
                    aria-label={`Delete ${entry.exercise} ${entrySummary(entry, unit)}`}
                    onClick={() => deleteEntry(sessionId, entryIndex)}
                  >
                    ✕
                  </button>
                </span>
                {editingKey === `${sessionId}-${entryIndex}` && (
                  <EntryEditor entry={entry} unit={unit}
                    onCancel={() => setEditingKey(null)}
                    onSave={(sets) => {
                      const { previous } = editEntrySets(gym.sessions, sessionId, entryIndex, sets);
                      patch((st) => {
                        st.gym.sessions = editEntrySets(st.gym.sessions, sessionId, entryIndex, sets).sessions;
                        return st;
                      });
                      setEditingKey(null);
                      if (previous) setUndo({ kind: "edited", sessionId, entryIndex, previous });
                      setQuickMsg(`Updated ${entry.exercise} sets.`);
                    }} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      </details>

      <p className="gym-note" data-gym-reveal>
        {gymStreaks.currentDayStreak > 0
          ? `${gymStreaks.currentDayStreak}-day streak · `
          : ""}
        History, records and settings live in{" "}
        <Link href="/gym/progress">Progress</Link>. All routines are in{" "}
        <Link href="/gym/plan">Plan</Link> — start any one, any day.
      </p>
    </div>
  );
}
