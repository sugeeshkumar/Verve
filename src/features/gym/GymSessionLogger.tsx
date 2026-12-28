"use client";

// GymSessionLogger — /gym/session (G3). Phone-first set logger with
// rest timer. The active session lives in the gym slice, so leaving,
// reloading or backgrounding loses nothing; typing is debounced into
// patch() (whole-state clone per save), meaningful actions flush now.
// Rest countdown is timestamp-based; the finish beep/vibration only
// fire while the page is alive — iOS gives web pages no background
// alarm, so a locked phone won't buzz (stated in the UI).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid, type GymActiveSession } from "@/lib/store";
import { GROUP_LABEL } from "./muscles";
import { isBarbellExercise, platePlan } from "./body";
import { getExerciseNote, libraryById, setExerciseNote } from "./library";
import { displayToKg, fmtVolume, fmtWeight, kgToDisplay } from "./units";
import { searchLibrary } from "./library";
import {
  activeCounts, addExerciseToActive, adjustRest, clearRest,
  discardActiveSession, finishActiveSession, lastPerformance,
  primaryGroupOf, progressionHint, restRemainingSeconds, startFreestyleSession, startRest,
  summarizeActive, type SessionSummary,
} from "./session";

const fmtClock = (totalSeconds: number) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};

function beepAndBuzz() {
  try { navigator.vibrate?.([200, 80, 200]); } catch { /* unsupported */ }
  try {
    const Ctx = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.75);
    osc.onended = () => void ctx.close();
  } catch { /* audio blocked — visual countdown still shows */ }
}

export default function GymSessionLogger() {
  const { state, patch, todayKey } = usePlanner();
  const router = useRouter();
  const gym = state.gym;
  const unit = gym.settings.units;
  const stored = gym.activeSession ?? null;

  // Local draft of the active session; flushed to patch() debounced
  // for typing, immediately for ticks/timer/structural changes.
  const [draft, setDraft] = useState<GymActiveSession | null>(null);
  const draftRef = useRef<GymActiveSession | null>(null);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [burnKey, setBurnKey] = useState<string | null>(null);
  const [addQuery, setAddQuery] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const summaryRef = useRef<HTMLDivElement>(null);

  // Adopt the stored session once (or when a different one appears).
  useEffect(() => {
    if (stored && draftRef.current?.id !== stored.id) {
      const copy = structuredClone(stored);
      draftRef.current = copy;
      setDraft(copy);
    }
    if (!stored && draftRef.current && !summary) {
      draftRef.current = null;
      setDraft(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored?.id]);

  const flush = (next: GymActiveSession) => {
    if (flushTimer.current) clearTimeout(flushTimer.current);
    const snapshot = structuredClone(next);
    patch((s) => { s.gym.activeSession = snapshot; return s; });
  };
  const update = (fn: (a: GymActiveSession) => void, immediate = false) => {
    const cur = draftRef.current;
    if (!cur) return;
    const next = structuredClone(cur);
    fn(next);
    draftRef.current = next;
    setDraft(next);
    if (immediate) flush(next);
    else {
      if (flushTimer.current) clearTimeout(flushTimer.current);
      flushTimer.current = setTimeout(() => flush(next), 500);
    }
  };

  // Flush pending typing if the tab hides/closes mid-set.
  useEffect(() => {
    const onHide = () => {
      if (draftRef.current) flush(draftRef.current);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clock tick for elapsed + rest countdown; beep once at zero.
  const restLeft = draft ? restRemainingSeconds(draft, nowMs) : 0;
  const prevRestLeft = useRef(0);
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (prevRestLeft.current > 0 && restLeft === 0 && draft?.restEndsAt) {
      beepAndBuzz();
      update((a) => clearRest(a), true);
    }
    prevRestLeft.current = restLeft;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restLeft]);

  useEffect(() => {
    if (!summary || !summaryRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.from(summaryRef.current.children, {
      opacity: 0, y: 18, scale: 0.97, duration: 0.6,
      ease: "back.out(1.6)", stagger: 0.09,
    });
  }, [summary]);

  const addResults = useMemo(
    () => (addQuery ? searchLibrary(addQuery, "all", gym.customExercises).slice(0, 6) : []),
    [addQuery, gym.customExercises]
  );

  if (summary) {
    return (
      <div ref={summaryRef} className="gym-summary" aria-label="Workout summary">
        <div className="gym-burst" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <span key={i} style={{
              "--a": `${(i / 26) * 360}deg`,
              "--d": `${70 + (i % 5) * 26}px`,
              animationDelay: `${(i % 7) * 0.045}s`,
            } as React.CSSProperties} />
          ))}
        </div>
        <div className="gym-summary-flame" aria-hidden="true">🔥</div>
        <h1>Workout done</h1>
        <p className="gym-sub">
          {summary.doneSets} sets · {fmtVolume(summary.volumeKg, unit)} moved ·{" "}
          {summary.durationMin} min
        </p>
        {summary.musclesLit.length > 0 && (
          <p className="gym-lit-chips">
            {summary.musclesLit.map((g) => (
              <span key={g} className="gym-lit-chip">{GROUP_LABEL[g]} lit</span>
            ))}
          </p>
        )}
        {summary.prs.map((pr) => (
          <p key={pr.exercise} className="gym-pr">
            🏆 New PR — {pr.exercise} {fmtWeight(pr.weightKg, unit)} (was {fmtWeight(pr.previousKg, unit)})
          </p>
        ))}
        <Link className="gym-btn gym-start-btn" href="/gym">
          See your body map
        </Link>
      </div>
    );
  }

  if (!draft) {
    return (
      <div>
        <div className="gym-hero">
          <h1>Session</h1>
          <p className="gym-sub">No workout in progress.</p>
        </div>
        <div className="gym-empty">
          <p style={{ marginTop: 0 }}>
            Start today&rsquo;s routine from Gym Today or Plan, or go freestyle
            and add exercises as you train.
          </p>
          <div className="gym-field-row">
            <Link className="gym-btn" href="/gym">Today&rsquo;s routine</Link>
            <button
              className="gym-btn ghost"
              onClick={() => patch((s) => {
                startFreestyleSession(s.gym, todayKey, Date.now(), uid);
                return s;
              })}
            >
              Start freestyle
            </button>
          </div>
        </div>
      </div>
    );
  }

  const counts = activeCounts(draft);
  const elapsed = Math.max(0, Math.floor((nowMs - draft.startedAt) / 1000));
  const restTotal = draft.restTotalSeconds ?? gym.settings.restSeconds;
  const ringPct = draft.restEndsAt
    ? Math.min(1, restLeft / Math.max(1, restTotal)) : 0;

  const toggleSet = (entryId: string, setIndex: number) => {
    const entry = draft.entries.find((e) => e.id === entryId);
    const willBeDone = entry ? !entry.sets[setIndex].done : false;
    update((a) => {
      const e = a.entries.find((x) => x.id === entryId);
      if (!e) return;
      e.sets[setIndex].done = willBeDone;
      if (willBeDone && !e.sets[setIndex].warmup)
        startRest(a, gym.settings.restSeconds, Date.now());
    }, true);
    if (willBeDone) {
      setBurnKey(`${entryId}-${setIndex}-${Date.now()}`);
      try { navigator.vibrate?.(18); } catch { /* unsupported */ }
    }
    setNowMs(Date.now());
  };

  const finish = () => {
    if (counts.done === 0) {
      alert("Tick at least one set done first — or discard the session below.");
      return;
    }
    const undone = counts.total - counts.done;
    if (undone > 0 && !confirm(
      `${undone} set${undone === 1 ? "" : "s"} not ticked — they won't count. Finish anyway?`))
      return;
    // Summary from the draft (latest typing) before committing.
    const gymWithDraft = { ...gym, activeSession: draft };
    const sum = summarizeActive(gymWithDraft, draft, Date.now());
    let committed = false;
    patch((s) => {
      s.gym.activeSession = structuredClone(draft);
      committed = finishActiveSession(s.gym, Date.now(), uid) !== null;
      return s;
    });
    if (!committed) return;
    const lit = sum.musclesLit[0];
    if (lit) {
      try { sessionStorage.setItem("verve-gym-lit", lit); } catch { /* ignore */ }
    }
    draftRef.current = null;
    setDraft(null);
    setSummary(sum);
  };

  const discard = () => {
    if (!confirm("Discard this workout? Ticked sets won't be saved.")) return;
    patch((s) => { discardActiveSession(s.gym); return s; });
    draftRef.current = null;
    setDraft(null);
    router.push("/gym");
  };

  return (
    <div className="gym-logger">
      <div className="gym-logger-head">
        <div>
          <small>Workout in progress · {fmtClock(elapsed)}</small>
          <h1>{draft.title}</h1>
          <p className="gym-sub">
            {counts.done} of {counts.total} sets done. Lift, tick ✓, rest.
            Progress saves automatically.
          </p>
        </div>
        <Link className="gym-btn ghost" href="/gym">← Today</Link>
      </div>
      <div className="gym-progress" aria-hidden="true">
        <span style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }} />
      </div>

      <section className={`gym-rest${draft.restEndsAt && restLeft <= 10 && restLeft > 0 ? " hot" : ""}`} aria-label="Rest timer">
        {draft.restEndsAt ? (
          <>
            <div className="gym-rest-ring" aria-live="polite">
              <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true">
                <circle cx="40" cy="40" r="34" className="gym-ring-bg" />
                <circle
                  cx="40" cy="40" r="34" className="gym-ring-fg"
                  strokeDasharray={`${2 * Math.PI * 34}`}
                  strokeDashoffset={`${2 * Math.PI * 34 * (1 - ringPct)}`}
                />
              </svg>
              <b>{fmtClock(restLeft)}</b>
            </div>
            <div className="gym-rest-actions">
              <span>Rest</span>
              <button onClick={() => update((a) => adjustRest(a, -15, Date.now()), true)}>−15s</button>
              <button onClick={() => update((a) => adjustRest(a, 15, Date.now()), true)}>+15s</button>
              <button onClick={() => update((a) => clearRest(a), true)}>Skip</button>
            </div>
          </>
        ) : (
          <div className="gym-rest-actions">
            <span>Rest timer</span>
            {[60, 90, 120, 180].map((s) => (
              <button
                key={s}
                onClick={() => {
                  update((a) => startRest(a, s, Date.now()), true);
                  setNowMs(Date.now());
                }}
              >
                {fmtClock(s)}
              </button>
            ))}
          </div>
        )}
        <p className="gym-note">
          Auto-starts when you tick a set. Beep/vibration need the page open —
          iOS won&rsquo;t alarm from a locked phone.
        </p>
      </section>

      {draft.entries.map((entry, entryIndex) => {
        const last = lastPerformance(gym.sessions, entry.exercise, entry.exerciseId, unit);
        const primary = primaryGroupOf(entry.exercise, gym.customExercises);
        const isSuperset = /superset/i.test(entry.note ?? "");
        const allDone = entry.sets.length > 0 && entry.sets.every((s) => s.done);
        return (
          <section
            key={entry.id}
            className={`gym-logger-exercise${entry.skipped ? " skipped" : ""}${isSuperset ? " superset" : ""}${allDone ? " done" : ""}`}
            aria-label={entry.exercise}
          >
            <div className="gym-logger-exercise-head">
              <div>
                <strong>{entry.exercise}</strong>
                {isSuperset && <span className="gym-superset-badge">superset</span>}
                <span className="gym-note gym-block">
                  {primary ? GROUP_LABEL[primary] : ""}
                  {entry.note ? ` · ${entry.note}` : ""}
                  {last ? ` · last ${last.date}: ${last.summary}` : " · first time logging this"}
                </span>
              </div>
              <div className="gym-plan-actions">
                <button
                  aria-label={`Move ${entry.exercise} up`}
                  onClick={() => update((a) => {
                    if (entryIndex === 0) return;
                    [a.entries[entryIndex - 1], a.entries[entryIndex]] =
                      [a.entries[entryIndex], a.entries[entryIndex - 1]];
                  }, true)}
                >↑</button>
                <button
                  aria-label={`Move ${entry.exercise} down`}
                  onClick={() => update((a) => {
                    if (entryIndex >= a.entries.length - 1) return;
                    [a.entries[entryIndex + 1], a.entries[entryIndex]] =
                      [a.entries[entryIndex], a.entries[entryIndex + 1]];
                  }, true)}
                >↓</button>
                <button
                  aria-label={`${entry.skipped ? "Unskip" : "Skip"} ${entry.exercise}`}
                  onClick={() => update((a) => {
                    const e = a.entries.find((x) => x.id === entry.id);
                    if (e) e.skipped = !e.skipped;
                  }, true)}
                >{entry.skipped ? "↩" : "⤼"}</button>
                <button
                  aria-label={`Remove ${entry.exercise} from session`}
                  onClick={() => update((a) => {
                    a.entries = a.entries.filter((x) => x.id !== entry.id);
                  }, true)}
                >✕</button>
              </div>
            </div>

            {(() => {
              const userNote = getExerciseNote(gym, entry.exercise, entry.exerciseId);
              const draftNote = noteDrafts[entry.id];
              const hint = progressionHint(last, entry.targetReps ?? 0, unit);
              return (
                <>
                  {hint && (
                    <p className={`gym-progression${hint.kind === "up" ? " up" : ""}`} role="status">
                      <span>{hint.kind === "up" ? "📈" : "🎯"} {hint.message}</span>
                      {hint.kind === "up" && (
                        <button type="button" className="gym-undo"
                          aria-label={`Apply ${fmtWeight(hint.suggestedKg, unit)} to first working set of ${entry.exercise}`}
                          onClick={() => update((a) => {
                            const e = a.entries.find((x) => x.id === entry.id);
                            const first = e?.sets.find((x) => !x.warmup);
                            if (first) first.weightKg = hint.suggestedKg;
                          }, true)}>
                          Apply {fmtWeight(hint.suggestedKg, unit)}
                        </button>
                      )}
                    </p>
                  )}
                  <div className="gym-exercise-note">
                    {userNote && draftNote === undefined && (
                      <p className="gym-note">📝 {userNote}</p>
                    )}
                    {draftNote === undefined ? (
                      <button type="button" className="gym-undo"
                        aria-label={`${userNote ? "Edit" : "Add"} note for ${entry.exercise}`}
                        onClick={() => setNoteDrafts((d) => ({ ...d, [entry.id]: userNote }))}>
                        {userNote ? "Edit note" : "+ Add note"}
                      </button>
                    ) : (
                      <form onSubmit={(ev) => {
                        ev.preventDefault();
                        patch((st) => {
                          setExerciseNote(st.gym, entry.exercise, entry.exerciseId, draftNote);
                          return st;
                        });
                        setNoteDrafts((d) => { const n = { ...d }; delete n[entry.id]; return n; });
                      }}>
                        <input value={draftNote} maxLength={240} autoFocus
                          placeholder="e.g. seat height 4, grip wide"
                          aria-label={`Your note for ${entry.exercise}`}
                          onChange={(ev) => setNoteDrafts((d) => ({ ...d, [entry.id]: ev.target.value }))} />
                        <span className="gym-note-actions">
                          <button className="gym-undo" type="submit">Save note</button>
                          <button className="gym-undo" type="button"
                            onClick={() => setNoteDrafts((d) => { const n = { ...d }; delete n[entry.id]; return n; })}>
                            Cancel
                          </button>
                        </span>
                      </form>
                    )}
                  </div>
                </>
              );
            })()}

            {!entry.skipped && (
              <>
                <div className="gym-set-head" aria-hidden="true">
                  <span>Set</span><span>weight ({unit})</span><span>reps</span><span>done</span>
                </div>
                {entry.sets.map((set, setIndex) => {
                  const stepW = unit === "lb" ? 5 : 2.5;
                  const bumpWeight = (dir: number) => update((a) => {
                    const st = a.entries.find((x) => x.id === entry.id)?.sets[setIndex];
                    if (!st) return;
                    const cur = kgToDisplay(st.weightKg, unit);
                    st.weightKg = Math.min(1000,
                      displayToKg(Math.max(0, Math.round((cur + dir * stepW) * 100) / 100), unit));
                  }, true);
                  const bumpReps = (dir: number) => update((a) => {
                    const st = a.entries.find((x) => x.id === entry.id)?.sets[setIndex];
                    if (st) st.reps = Math.min(1000, Math.max(0, st.reps + dir));
                  }, true);
                  return (
                  <div key={setIndex} className={`gym-set-row${set.done ? " done" : ""}${set.warmup ? " warmup" : ""}${burnKey?.startsWith(`${entry.id}-${setIndex}-`) ? " burn" : ""}`}>
                    <span className="gym-set-num">
                      {set.warmup ? "W" : setIndex + 1 - entry.sets.slice(0, setIndex).filter((x) => x.warmup).length}
                    </span>
                    <span className="gym-stepper">
                      <button type="button" aria-label={`Less weight, ${entry.exercise} set ${setIndex + 1}`}
                        onClick={() => bumpWeight(-1)}>−</button>
                      <input
                        type="number" inputMode="decimal" min={0} step={unit === "lb" ? "1" : "0.5"}
                        value={set.weightKg ? kgToDisplay(set.weightKg, unit) : ""}
                        placeholder="0"
                        aria-label={`${entry.exercise} set ${setIndex + 1} weight in ${unit}`}
                        onChange={(e) => update((a) => {
                          const st = a.entries.find((x) => x.id === entry.id)?.sets[setIndex];
                          if (st) st.weightKg = Math.min(1000, displayToKg(Number(e.target.value) || 0, unit));
                        })}
                        onBlur={() => draftRef.current && flush(draftRef.current)}
                      />
                      <button type="button" aria-label={`More weight, ${entry.exercise} set ${setIndex + 1}`}
                        onClick={() => bumpWeight(1)}>+</button>
                    </span>
                    <span className="gym-stepper">
                      <button type="button" aria-label={`Fewer reps, ${entry.exercise} set ${setIndex + 1}`}
                        onClick={() => bumpReps(-1)}>−</button>
                      <input
                        type="number" inputMode="numeric" min={0}
                        value={set.reps || ""}
                        placeholder="0"
                        aria-label={`${entry.exercise} set ${setIndex + 1} reps`}
                        onChange={(e) => update((a) => {
                          const st = a.entries.find((x) => x.id === entry.id)?.sets[setIndex];
                          if (st) st.reps = Math.min(1000, Math.max(0, Math.round(Number(e.target.value) || 0)));
                        })}
                        onBlur={() => draftRef.current && flush(draftRef.current)}
                      />
                      <button type="button" aria-label={`More reps, ${entry.exercise} set ${setIndex + 1}`}
                        onClick={() => bumpReps(1)}>+</button>
                    </span>
                    <button
                      type="button"
                      className={`gym-set-done${set.done ? " on" : ""}`}
                      aria-pressed={set.done}
                      aria-label={`Mark ${entry.exercise} set ${setIndex + 1} ${set.done ? "not done" : "done"}`}
                      onClick={() => toggleSet(entry.id, setIndex)}
                    >
                      {set.done ? "✓" : "○"}
                    </button>
                    <button
                      type="button"
                      className={`gym-warmup-toggle${set.warmup ? " on" : ""}`}
                      aria-pressed={Boolean(set.warmup)}
                      aria-label={`${set.warmup ? "Make working set" : "Make warm-up set"}, ${entry.exercise} set ${setIndex + 1}`}
                      title="Warm-up set — doesn't count toward records"
                      onClick={() => update((a) => {
                        const st = a.entries.find((x) => x.id === entry.id)?.sets[setIndex];
                        if (st) st.warmup = !st.warmup;
                      }, true)}
                    >W</button>
                  </div>
                  );
                })}
                {(() => {
                  const equip = entry.exerciseId ? libraryById(entry.exerciseId)?.equipment ?? "" : "";
                  if (!isBarbellExercise(entry.exercise, equip)) return null;
                  const top = Math.max(0, ...entry.sets.filter((x) => !x.warmup).map((x) => x.weightKg));
                  const plan = top > 0 ? platePlan(kgToDisplay(top, unit), unit) : null;
                  if (!plan) return null;
                  return (
                    <p className="gym-plates" role="status">
                      🏋️ Plates for {plan.achievedDisplay} {unit}: bar {plan.barDisplay} +{" "}
                      {plan.perSide.map((pl) => `${pl.count}×${pl.plate}`).join(" + ")} per side
                      {!plan.exact ? ` (closest to ${plan.totalDisplay})` : ""}
                    </p>
                  );
                })()}
                <div className="gym-set-tools">
                  <button
                    onClick={() => update((a) => {
                      const e = a.entries.find((x) => x.id === entry.id);
                      if (!e) return;
                      const prev = e.sets[e.sets.length - 1];
                      e.sets.push(prev
                        ? { weightKg: prev.weightKg, reps: prev.reps, done: false }
                        : { weightKg: 0, reps: 0, done: false });
                    }, true)}
                  >+ Add set</button>
                  <button
                    onClick={() => update((a) => {
                      const e = a.entries.find((x) => x.id === entry.id);
                      if (!e) return;
                      const first = e.sets.find((x) => !x.warmup) ?? e.sets[0];
                      e.sets.unshift({
                        weightKg: first ? Math.round(first.weightKg * 0.5 * 2) / 2 : 0,
                        reps: first?.reps ?? 8, done: false, warmup: true,
                      });
                    }, true)}
                  >+ Warm-up set (W)</button>
                  {entry.sets.length > 1 && (
                    <button
                      onClick={() => update((a) => {
                        const e = a.entries.find((x) => x.id === entry.id);
                        if (e) e.sets.pop();
                      }, true)}
                    >− Remove set</button>
                  )}
                </div>
              </>
            )}
            {entry.skipped && <p className="gym-note">Skipped — won&rsquo;t count. ↩ to bring it back.</p>}
          </section>
        );
      })}

      <div className="gym-add-exercise">
        <input
          value={addQuery}
          onChange={(e) => setAddQuery(e.target.value)}
          placeholder="Add another exercise…"
          aria-label="Search library to add an exercise"
        />
        {addQuery && (
          <ul>
            {addResults.map((e) => (
              <li key={e.id}>
                <span>{e.name} <span className="gym-note">· {GROUP_LABEL[e.primary]}</span></span>
                <button
                  className="gym-undo"
                  onClick={() => {
                    update((a) => {
                      addExerciseToActive(a, gym.sessions, e.name, e.id, uid);
                    }, true);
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

      <div className="gym-logger-foot">
        <button className="gym-btn gym-start-btn" onClick={finish}>
          Finish workout · {counts.done} sets
        </button>
        <button className="gym-btn danger" onClick={discard}>Discard</button>
      </div>
    </div>
  );
}
