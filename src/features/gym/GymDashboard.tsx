"use client";

// GymDashboard — /gym home. Real 3D anatomical muscle model hero
// (human-muscle-rig, CC BY 4.0 — NOTICE.md), lazy-loaded so Three.js
// and the model ship only on Gym routes. Muscles glow ember from real
// logged weekly sets; skipped groups stay dark. Day score, next
// muscle, week body-by-body and quick-type logging follow the
// fitness-planner reel experience. Honest empty states throughout.

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid, type GymSessionEntry } from "@/lib/store";
import {
  GROUP_LABEL, bodyLitPercent, dayScore, entrySummary, glowFor, groupsForExercise,
  litGroupCount, nextMuscle, parseQuickLog, removeEntryAt, removeMatchingEntry,
  restoreEntry, setsLeftToday, setsOnDay, weekByBody, weeklySets,
  type MuscleGroup, type RemovedEntry,
} from "./muscles";
import { streaks } from "./progress";
import { nextInRotation, routineForWeekday, seedSugeeshPlan } from "./library";
import { startFreestyleSession, startSessionFromRoutine } from "./session";
import { fmtWeight } from "./units";
import {
  CARDIO_KINDS, cardioLegGlowSets, cardioMinutesOnDay, cardioSummary,
  parseCardioQuick, removeCardio, restoreCardio, weeklyCardio,
} from "./cardio";
import EntryEditor from "./EntryEditor";
import { editEntrySets } from "./muscles";

const MuscleScene = dynamic(() => import("./MuscleScene"), {
  ssr: false,
  loading: () => (
    <div className="gym-scene gym-scene-tall" aria-hidden="true">
      <span className="gym-scene-loading">Loading anatomy…</span>
    </div>
  ),
});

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
        .from(".gym-scene-wrap", {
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

  const topSetKg = gym.sessions.reduce<number | null>((best, s) => {
    for (const e of s.entries)
      for (const set of e.sets)
        if (set.done && set.weightKg > 0 && (best === null || set.weightKg > best))
          best = set.weightKg;
    return best;
  }, null);
  const lastSession = [...gym.sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestWeight = [...gym.bodyWeight].sort((a, b) => b.date.localeCompare(a.date))[0];

  const sets = useMemo(() => weeklySets(gym.sessions, todayKey, gym.customExercises), [gym.sessions, todayKey]);
  const glowSets = useMemo(() => ({
    ...sets, legs: sets.legs + cardioLegGlowSets(gym.cardio, todayKey),
  }), [sets, gym.cardio, todayKey]);
  const glow = useMemo(() => glowFor(glowSets), [glowSets]);
  const next = nextMuscle(sets);
  const week = useMemo(() => weekByBody(gym.sessions, todayKey, gym.customExercises), [gym.sessions, todayKey]);
  const today = state.days[todayKey];
  const score = dayScore({
    setsToday: setsOnDay(gym.sessions, todayKey),
    water: today?.water ?? 0, waterGoal: state.settings.waterGoal,
    sleepMinutes: today?.sleepMinutes ?? null,
    habitsDone: today?.doneHabits.length ?? 0, habitsTotal: state.habits.length,
    cardioMinutes: cardioMinutesOnDay(gym.cardio, todayKey),
  });
  const weekTotal = Math.round(Object.values(sets).reduce((a, b) => a + b, 0));
  const bodyLit = bodyLitPercent(glowSets);
  const litGroups = litGroupCount(glowSets);
  const gymStreaks = streaks(gym.sessions, todayKey, gym.cardio);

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
  const [pulse, setPulse] = useState<{ group: MuscleGroup; nonce: number } | null>(null);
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
        setPulse({ group: "legs", nonce: Date.now() });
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
    if (primary) setPulse({ group: primary, nonce: Date.now() });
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
        setPulse({ group: lit as MuscleGroup, nonce: Date.now() });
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
    if (kind.leg) setPulse({ group: "legs", nonce: Date.now() });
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

  const weekday = (new Date(todayKey + "T12:00:00").getDay() + 6) % 7;
  const todaysRoutine = routineForWeekday(gym, weekday) ?? nextInRotation(gym);
  const routineIsAssigned = Boolean(routineForWeekday(gym, weekday));

  return (
    <div ref={rootRef}>
      <div className="gym-hero gym-hero-row" data-gym-reveal>
        <div>
          <p className="gym-kicker">One week · whole body</p>
          <h1>Light it up, {state.settings.name}</h1>
          <p className="gym-sub">
            {gym.sessions.length === 0
              ? "Log a set and watch the muscle burn."
              : `${weekTotal} sets this week · body ${bodyLit}% lit · ${GROUP_LABEL[next]} next.`}
          </p>
        </div>
        <div className="gym-score" aria-label={`Day score ${score} of 100`}>
          <b>{shownScore}</b><span>day score</span>
        </div>
      </div>

      {sets[next] === 0 && gym.sessions.length > 0 && (
        <div className="gym-alert" data-gym-reveal>
          ⚠ 0 {GROUP_LABEL[next].toLowerCase()} sets this week — they stay dark until you train them.
        </div>
      )}

      <div>
        <MuscleScene glow={glow} pulse={pulse} defaultView={gym.settings.modelView ?? "front"} />
      </div>

      <div className="gym-bodylit" data-gym-reveal aria-label={`Body ${bodyLit} percent lit this week`}>
        <div className="gym-bodylit-head">
          <span>{litGroups}/7 muscle groups lit</span>
          <b>{bodyLit}%</b>
        </div>
        <div className="gym-bodylit-track">
          <span style={{ width: `${bodyLit}%` }} />
        </div>
        <p className="gym-note">
          {bodyLit >= 100
            ? "Whole body lit. That's the week."
            : `${weekTotal} sets banked — ${GROUP_LABEL[next].toLowerCase()} still dark.`}
        </p>
      </div>

      <div className="gym-stats-row" data-gym-reveal aria-label="Today's stats">
        <div><b>{today?.water ?? 0}/{state.settings.waterGoal}</b><span>water</span></div>
        <div>
          <b>{today?.sleepMinutes ? `${Math.floor(today.sleepMinutes / 60)}:${String(today.sleepMinutes % 60).padStart(2, "0")}` : "—"}</b>
          <span>sleep</span>
        </div>
        <div><b>{gymStreaks.currentDayStreak}</b><span>day streak</span></div>
        <div><b>{weekTotal}</b><span>sets / week</span></div>
      </div>

      <div className="gym-week" data-gym-reveal aria-label="This week, body by body">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => {
          const planned = routineForWeekday(gym, i);
          return (
            <span key={d} className={week[i] ? "done" : planned ? "planned" : ""}>
              {d}<br />
              {week[i]
                ? GROUP_LABEL[week[i] as MuscleGroup]
                : planned
                  ? planned.name.replace(/^Day \d+ · /, "")
                  : "Rest"}
            </span>
          );
        })}
      </div>

      {todaysRoutine && (
        <section className="gym-today-routine" data-gym-reveal aria-label="Today's routine">
          <div className="gym-section-head">
            <div>
              <small>{routineIsAssigned ? "Today" : "Next in rotation"}</small>
              <h2>{todaysRoutine.name}{todaysRoutine.focus ? ` — ${todaysRoutine.focus}` : ""}</h2>
              {(() => {
                const sl = setsLeftToday(todaysRoutine.exercises, todaysEntries.map((t) => t.entry));
                return (
                  <p className="gym-sets-left" role="status">
                    {sl.left === 0
                      ? `All ${sl.planned} sets done — ${todaysRoutine.name} complete 🔥`
                      : `${sl.left} set${sl.left === 1 ? "" : "s"} left · ${sl.done}/${sl.planned} done`}
                  </p>
                );
              })()}
            </div>
            <Link className="gym-btn ghost" href="/gym/plan">Plan</Link>
          </div>
          <ol>
            {todaysRoutine.exercises.map((e) => {
              const doneToday = todaysEntries.some(
                (t) => t.entry.exercise.toLowerCase() === e.name.toLowerCase());
              return (
                <li key={e.id} className={doneToday ? "done" : ""}>
                  <span aria-hidden="true">{doneToday ? "✓" : "○"}</span>
                  <span className="gym-plan-main">
                    {e.name}
                    {e.note && <span className="gym-note gym-block">{e.note}</span>}
                  </span>
                  <span className="gym-note">{e.sets} sets{e.reps ? ` × ${e.reps}` : ""}</span>
                  <button
                    type="button"
                    className="gym-undo"
                    aria-label={`Quick-log ${e.name}`}
                    onClick={() => {
                      setQuick(`${e.name} `);
                      document.getElementById("gym-quick-input")?.focus();
                    }}
                  >
                    Log
                  </button>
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
            Guided sets with last-time weights and a rest timer — or tap Log
            on an exercise to quick-type it instead.
          </p>
        </section>
      )}

      {gym.activeSession && !todaysRoutine && (
        <button className="gym-btn gym-start-btn" data-gym-reveal onClick={() => router.push("/gym/session")}>
          Resume workout · {gym.activeSession.title}
        </button>
      )}
      {!gym.activeSession && (
        <button className="gym-btn ghost gym-start-btn" data-gym-reveal onClick={startFreestyle}>
          Start freestyle workout
        </button>
      )}

      <form className="gym-quick" data-gym-reveal onSubmit={submitQuick}>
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

      <form className="gym-cardio" data-gym-reveal onSubmit={submitCardio} aria-label="Log cardio">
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

      {todaysEntries.length > 0 && (
        <section className="gym-today-log" data-gym-reveal aria-label="Today's log">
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

      <div className="gym-grid">
        <div className="gym-card" data-gym-reveal>
          <small>Workouts logged</small>
          <div className="gym-big">{gym.sessions.length}</div>
          <div className="gym-note">
            {lastSession ? `Last: ${lastSession.title} · ${lastSession.date}` : "No workouts yet — the first one is the seed."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Heaviest set</small>
          <div className="gym-big">{topSetKg ? fmtWeight(topSetKg, unit) : "—"}</div>
          <div className="gym-note">
            {topSetKg ? "Your strongest logged set so far." : "Log a set and your top plate appears here."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Routines</small>
          <div className="gym-big">{gym.routines.length}</div>
          <div className="gym-note">
            {gym.routines.length ? gym.routines.map((r) => r.name).join(" · ") : "No routines yet."}
          </div>
        </div>
        <div className="gym-card" data-gym-reveal>
          <small>Body weight</small>
          <div className="gym-big">{latestWeight ? fmtWeight(latestWeight.kg, unit) : "—"}</div>
          <div className="gym-note">
            {latestWeight ? `Logged ${latestWeight.date} · ` : "Not logged yet · "}
            <Link href="/gym/progress">Progress</Link>
          </div>
        </div>
      </div>

      <section className="gym-section" data-gym-reveal>
        <h2>Your routines</h2>
        {gym.routines.length === 0 ? (
          <div className="gym-empty">
            <p style={{ marginTop: 0 }}>
              Load your 6-day plan — Push 1 · Pull 1 · Leg · Push 2 · Pull 2 ·
              Push 3 — or build routines in Plan. Quick-type logging works
              above either way.
            </p>
            <button className="gym-btn" onClick={addMyPlan}>
              Add my 6-day plan
            </button>
          </div>
        ) : (
          gym.routines.map((r) => (
            <div className="gym-routine" key={r.id}>
              <div>
                <strong>{r.name}</strong>
                {r.focus && <span className="gym-note"> · {r.focus}</span>}
                <div className="gym-note">
                  {r.exercises.map((e) => e.name).join(" · ")}
                </div>
              </div>
              <span className="gym-routine-actions">
                <button className="gym-undo" onClick={() => startRoutine(r.id)}>
                  {gym.activeSession ? "Resume" : "▶ Start"}
                </button>
                <Link className="gym-undo" href="/gym/plan">Edit</Link>
              </span>
            </div>
          ))
        )}
      </section>

      <p className="gym-note" data-gym-reveal>
        Units ({unit}), rest timer ({gym.settings.restSeconds}s) and model
        view live in <Link href="/gym/progress#gym-settings">Forge settings</Link>.
      </p>
      <p className="gym-credit">
        Anatomy model: human-muscle-rig © 2026 Robin Neubauer, CC BY 4.0,
        adapted from BodyParts3D (© The Database Center for Life Science).
      </p>
    </div>
  );
}
