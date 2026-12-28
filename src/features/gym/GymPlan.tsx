"use client";

// GymPlan — /gym/plan (G2): routines + weekly assignment + rotation.
// Sugeesh's 6-day plan seeds on explicit tap only, never silently.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid, type GymRoutine } from "@/lib/store";
import { GROUP_LABEL, groupsForExercise } from "./muscles";
import {
  copyRoutine, duplicateStarters, getExerciseNote, nextInRotation,
  removeStarterRoutines, searchLibrary, seedStarterPlan, seedSugeeshPlan,
} from "./library";
import { lastCompletedSession, startRepeatLastSession, startSessionFromRoutine } from "./session";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function GymPlan() {
  const { state, patch, todayKey } = usePlanner();
  const router = useRouter();
  const gym = state.gym;
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [addQuery, setAddQuery] = useState("");
  const next = nextInRotation(gym);
  const hasSeeded = gym.routines.some((r) => r.seedKey?.startsWith("sugeesh-"));
  const dupStarters = duplicateStarters(gym);
  const lastWorkout = lastCompletedSession(gym.sessions);

  const addMyPlan = () => {
    let added = 0;
    patch((s) => { added = seedSugeeshPlan(s.gym, uid); return s; });
    setMsg(added
      ? `Added your 6-day plan (${added} routines), Mon–Sat assigned, Sun rest.`
      : "Your plan is already here — nothing duplicated.");
  };

  const addStarters = () => {
    let added = 0;
    patch((s) => { added = seedStarterPlan(s.gym, uid); return s; });
    setMsg(added
      ? "Added Push · Pull · Legs, assigned Mon · Wed · Fri."
      : "Push · Pull · Legs are already here — nothing duplicated.");
  };

  const cleanupStarters = () => {
    const names = dupStarters.map((r) => r.name).join(", ");
    if (!confirm(`Remove the starter workouts (${names})? Your Day 1–6 plan and all logged history stay.`)) return;
    let removed = 0;
    patch((s) => { removed = removeStarterRoutines(s.gym); return s; });
    setOpenId(null);
    setMsg(`Removed ${removed} starter workout${removed === 1 ? "" : "s"} — only your Day 1–6 plan remains. Logged history untouched.`);
  };

  const duplicateRoutine = (r: GymRoutine) => {
    let copyId: string | null = null;
    patch((s) => { copyId = copyRoutine(s.gym, r.id, uid)?.id ?? null; return s; });
    if (copyId) { setOpenId(copyId); setMsg(`Copied “${r.name}” — rename or tweak the copy below.`); }
  };

  const repeatLast = () => {
    if (!gym.activeSession)
      patch((s) => { startRepeatLastSession(s.gym, todayKey, Date.now(), uid); return s; });
    router.push("/gym/session");
  };

  const startRoutine = (r: GymRoutine) => {
    if (!gym.activeSession)
      patch((s) => {
        const routine = s.gym.routines.find((x) => x.id === r.id);
        if (routine) startSessionFromRoutine(s.gym, routine, todayKey, Date.now(), uid);
        return s;
      });
    router.push("/gym/session");
  };

  const createRoutine = () => {
    const id = uid();
    patch((s) => {
      s.gym.routines.push({ id, name: "New routine", exercises: [] });
      return s;
    });
    setOpenId(id);
  };

  const updateRoutine = (id: string, fn: (r: GymRoutine) => void) =>
    patch((s) => {
      const r = s.gym.routines.find((x) => x.id === id);
      if (r) fn(r);
      return s;
    });

  const deleteRoutine = (r: GymRoutine) => {
    if (!confirm(`Delete routine “${r.name}”? Logged workouts stay.`)) return;
    patch((s) => {
      s.gym.routines = s.gym.routines.filter((x) => x.id !== r.id);
      s.gym.weekPlan = s.gym.weekPlan.map((x) => (x === r.id ? null : x));
      if (s.gym.rotationNextId === r.id) delete s.gym.rotationNextId;
      return s;
    });
    setOpenId(null);
  };

  const move = (r: GymRoutine, i: number, dir: -1 | 1) =>
    updateRoutine(r.id, (x) => {
      const j = i + dir;
      if (j < 0 || j >= x.exercises.length) return;
      [x.exercises[i], x.exercises[j]] = [x.exercises[j], x.exercises[i]];
    });

  const addResults = useMemo(
    () => searchLibrary(addQuery, "all", gym.customExercises).slice(0, 6),
    [addQuery, gym.customExercises]
  );

  return (
    <div>
      <div className="gym-hero">
        <h1>Plan</h1>
        <p className="gym-sub">Your workouts for the week. Tap a workout to change its exercises — or just press Start on Today.</p>
      </div>

      {gym.routines.length === 0 && (
        <div className="gym-empty gym-setup" style={{ marginBottom: 16 }}>
          <p style={{ marginTop: 0 }}>
            <strong>Pick your split.</strong> Choose once — days and exercises
            stay editable. Nothing is added until you tap.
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
            <button className="gym-btn ghost gym-start-btn" onClick={createRoutine}>
              Start blank
              <span>Build your own workout from scratch</span>
            </button>
          </div>
        </div>
      )}
      {gym.routines.length > 0 && !hasSeeded && dupStarters.length === 0 && (
        <div className="gym-empty" style={{ marginBottom: 16 }}>
          <p style={{ marginTop: 0 }}>
            Your 6-day plan is ready to load: Push 1 · Pull 1 · Leg · Push 2 ·
            Pull 2 · Push 3, exercises in your order. Nothing is added until
            you tap.
          </p>
          <button className="gym-btn" onClick={addMyPlan}>Add my 6-day plan</button>
        </div>
      )}
      {dupStarters.length > 0 && (
        <div className="gym-empty gym-cleanup" role="status" style={{ marginBottom: 16 }}>
          <p style={{ marginTop: 0 }}>
            You have both your <strong>Day 1–6 plan</strong> and the generic
            starter workouts ({dupStarters.map((r) => r.name).join(", ")}).
            That duplication is what made “next in rotation” confusing.
            Remove the starters? Logged history stays either way.
          </p>
          <button className="gym-btn" onClick={cleanupStarters}>
            Remove starter workouts
          </button>
        </div>
      )}
      {!gym.activeSession && lastWorkout && (
        <button className="gym-btn ghost gym-start-btn" onClick={repeatLast} style={{ marginBottom: 16 }}>
          ↻ Repeat last workout · {lastWorkout.title} ({lastWorkout.date})
        </button>
      )}
      {msg && <p className="gym-note" role="status" style={{ color: "var(--gym-sage)" }}>{msg}</p>}

      {gym.routines.length > 0 && (
        <section className="gym-section" aria-label="Weekly assignment">
          <h2>Which workout on which day?</h2>
          <div className="gym-weekplan">
            {DAYS.map((d, i) => (
              <label key={d} className="gym-weekplan-day">
                <span>{d}</span>
                <select
                  value={gym.weekPlan[i] ?? ""}
                  aria-label={`${d} routine`}
                  onChange={(e) => patch((s) => {
                    s.gym.weekPlan[i] = e.target.value || null;
                    return s;
                  })}
                >
                  <option value="">Rest</option>
                  {gym.routines.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="gym-note" style={{ color: "var(--gym-muted)" }}>
            Six training days don&rsquo;t have to follow the calendar — next in
            rotation: <strong style={{ color: "var(--gym-ink)" }}>{next?.name ?? "—"}</strong>.
            Today shows the weekday assignment first, rotation as fallback.
          </p>
        </section>
      )}

      <section className="gym-section" aria-label="Routines">
        <div className="gym-section-head">
          <h2>Your workouts</h2>
          <button className="gym-btn ghost" onClick={createRoutine}>+ New workout</button>
        </div>
        {gym.routines.length === 0 && (
          <div className="gym-empty">No routines yet — pick a split above.</div>
        )}
        {gym.routines.map((r) => {
          const open = openId === r.id;
          return (
            <div className="gym-routine-card" key={r.id}>
              <button
                className="gym-routine-head"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : r.id)}
              >
                <span>
                  <strong>{r.name}</strong>
                  {r.focus && <span className="gym-note"> · {r.focus}</span>}
                  <span className="gym-note gym-block">
                    {r.exercises.length} exercises
                    {gym.weekPlan.includes(r.id)
                      ? ` · ${DAYS[gym.weekPlan.indexOf(r.id)]}`
                      : ""}
                    {next?.id === r.id ? " · next in rotation" : ""}
                  </span>
                </span>
                <span aria-hidden="true">{open ? "▾" : "▸"}</span>
              </button>

              {open && (
                <div className="gym-routine-body">
                  <div className="gym-field-row">
                    <label>
                      Name
                      <input
                        value={r.name}
                        onChange={(e) => updateRoutine(r.id, (x) => { x.name = e.target.value; })}
                      />
                    </label>
                    <label>
                      Focus
                      <input
                        value={r.focus ?? ""}
                        placeholder="Pecs + Tri"
                        onChange={(e) => updateRoutine(r.id, (x) => { x.focus = e.target.value; })}
                      />
                    </label>
                  </div>

                  <ol className="gym-plan-list">
                    {r.exercises.map((e, i) => {
                      const [primary] = groupsForExercise(e.name, gym.customExercises);
                      return (
                        <li key={e.id}>
                          <div className="gym-plan-main">
                            <strong>{e.name}</strong>
                            <span className="gym-note gym-block">
{primary ? GROUP_LABEL[primary] : "—"}
                              {e.note ? ` · ${e.note}` : ""}
                              {getExerciseNote(gym, e.name, e.exerciseId)
                                ? ` · 📝 ${getExerciseNote(gym, e.name, e.exerciseId)}` : ""}
                            </span>
                          </div>
                          <label className="gym-num">
                            sets
                            <input
                              type="number" min={1} max={20} value={e.sets}
                              aria-label={`${e.name} target sets`}
                              onChange={(ev) => updateRoutine(r.id, (x) => {
                                x.exercises[i].sets = Math.min(20, Math.max(1, Number(ev.target.value) || 1));
                              })}
                            />
                          </label>
                          <label className="gym-num">
                            reps
                            <input
                              type="number" min={0} max={100}
                              value={e.reps || ""}
                              placeholder="—"
                              aria-label={`${e.name} target reps`}
                              onChange={(ev) => updateRoutine(r.id, (x) => {
                                x.exercises[i].reps = Math.min(100, Math.max(0, Number(ev.target.value) || 0));
                              })}
                            />
                          </label>
                          <div className="gym-plan-actions">
                            <button aria-label={`Move ${e.name} up`} onClick={() => move(r, i, -1)}>↑</button>
                            <button aria-label={`Move ${e.name} down`} onClick={() => move(r, i, 1)}>↓</button>
                            <button
                              aria-label={`Remove ${e.name} from ${r.name}`}
                              onClick={() => updateRoutine(r.id, (x) => {
                                x.exercises = x.exercises.filter((y) => y.id !== e.id);
                              })}
                            >✕</button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {r.exercises.length === 0 && (
                    <p className="gym-note">No exercises yet — add from the library below.</p>
                  )}

                  <div className="gym-add-exercise">
                    <input
                      value={addQuery}
                      onChange={(e) => setAddQuery(e.target.value)}
                      placeholder="Add exercise — search library…"
                      aria-label={`Search library to add to ${r.name}`}
                    />
                    {addQuery && (
                      <ul>
                        {addResults.map((e) => (
                          <li key={e.id}>
                            <span>{e.name} <span className="gym-note">· {GROUP_LABEL[e.primary]}</span></span>
                            <button
                              className="gym-undo"
                              onClick={() => {
                                updateRoutine(r.id, (x) => {
                                  x.exercises.push({
                                    id: uid(), exerciseId: e.id, name: e.name,
                                    sets: 3, reps: 0,
                                  });
                                });
                                setAddQuery("");
                              }}
                            >Add</button>
                          </li>
                        ))}
                        {addResults.length === 0 && (
                          <li><span className="gym-note">
                            No match — create it in <Link href="/gym/library">Library</Link> first.
                          </span></li>
                        )}
                      </ul>
                    )}
                  </div>

                  <div className="gym-field-row gym-routine-actions-row" style={{ marginTop: 14 }}>
                    <button className="gym-btn" onClick={() => startRoutine(r)}>
                      {gym.activeSession ? "Resume workout" : "▶ Start this routine"}
                    </button>
                    <button
                      className={next?.id === r.id ? "gym-btn ghost is-next" : "gym-btn ghost"}
                      disabled={next?.id === r.id}
                      aria-pressed={next?.id === r.id}
                      onClick={() => patch((s) => { s.gym.rotationNextId = r.id; return s; })}
                    >
                      {next?.id === r.id ? "✓ Next in rotation" : "Set as next in rotation"}
                    </button>
<button className="gym-btn ghost" onClick={() => duplicateRoutine(r)}>
                      Copy workout
                    </button>
                    <button className="gym-btn danger" onClick={() => deleteRoutine(r)}>
                      Delete routine
                    </button>
                  </div>
                  {next?.id === r.id && (
                    <p className="gym-note gym-rotation-confirm" role="status">
                      ✓ {r.name} is next in rotation — Today suggests it on
                      rest days and after you finish a workout.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
