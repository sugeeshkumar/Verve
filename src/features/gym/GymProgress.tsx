"use client";

// GymProgress — /gym/progress (G4): history, PR board, progression
// charts, weekly volume + muscle trend, consistency heatmap/streaks,
// body weight and fitness goals. Everything derives from real logged
// sessions; charts are hand-rolled SVG/divs in botanical-iron style
// (no chart library). Honest empty states throughout.

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePlanner } from "@/components/planner/PlannerProvider";
import { uid, type GymGoal, type GymGoalKind } from "@/lib/store";
import {
  GROUP_LABEL, MUSCLE_GROUPS, editEntrySets, entrySummary, removeEntryAt,
  restoreEntry, type MuscleGroup,
} from "./muscles";
import EntryEditor from "./EntryEditor";
import {
  cardioSummary, cardioWeeklyTrend, removeCardio, restoreCardio, weeklyCardio,
} from "./cardio";
import { EXERCISE_LIBRARY } from "./library";
import {
  bodyWeightSummary, exerciseSeries, goalProgress, heatmap, historyList,
  prBoard, prEvents, removeSession, restoreSession, sessionStats,
  sortedBodyWeight, streaks, trainedExercises, upsertBodyWeight, weeklyTrend,
} from "./progress";
import {
  displayToKg, fmtVolume, fmtWeight, fmtWeightDelta, kgToDisplay,
} from "./units";
import { compareLastTwo, oneRmTable, repRangeRecords } from "./body";

const fmtDate = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const fmtDateYear = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB",
    { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const fmtNum = (n: number) => n.toLocaleString("en-IN");

// ── tiny charts ──────────────────────────────────────────────────────
function LineChart({ series, unit }: {
  series: { label: string; color: string; points: { date: string; value: number }[] }[];
  unit: string;
}) {
  const all = series.flatMap((s) => s.points.map((p) => p.value));
  if (!all.length) return null;
  const W = 640, H = 210, padL = 44, padR = 14, padT = 16, padB = 26;
  const max = Math.max(...all), min = Math.min(...all);
  const span = Math.max(1, max - min);
  const yMin = Math.max(0, min - span * 0.25), yMax = max + span * 0.15;
  const n = Math.max(...series.map((s) => s.points.length));
  const x = (i: number, len: number) =>
    len <= 1 ? (padL + W - padR) / 2 : padL + (i / (len - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * (H - padT - padB);
  const dates = series[0].points;
  return (
    <div className="gym-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={series.map((s) =>
          `${s.label}: ${s.points.map((p) => `${fmtDate(p.date)} ${p.value}${unit}`).join(", ")}`
        ).join(". ")}>
        {[0, 0.5, 1].map((f) => {
          const v = yMin + f * (yMax - yMin), yy = y(v);
          return (
            <g key={f}>
              <line x1={padL} x2={W - padR} y1={yy} y2={yy} className="gym-chart-grid" />
              <text x={padL - 6} y={yy + 4} textAnchor="end" className="gym-chart-axis">
                {Math.round(v)}
              </text>
            </g>
          );
        })}
        {series.map((s) => (
          <g key={s.label}>
            {s.points.length > 1 && (
              <polyline fill="none" stroke={s.color} strokeWidth="2.5"
                strokeLinejoin="round" strokeLinecap="round"
                points={s.points.map((p, i) => `${x(i, s.points.length)},${y(p.value)}`).join(" ")} />
            )}
            {s.points.map((p, i) => (
              <circle key={p.date + i} cx={x(i, s.points.length)} cy={y(p.value)} r="4"
                fill={s.color}>
                <title>{`${s.label} · ${fmtDate(p.date)} · ${p.value} ${unit}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {dates.length > 0 && (
          <>
            <text x={padL} y={H - 6} className="gym-chart-axis">{fmtDate(dates[0].date)}</text>
            <text x={W - padR} y={H - 6} textAnchor="end" className="gym-chart-axis">
              {fmtDate(dates[dates.length - 1].date)}
            </text>
          </>
        )}
      </svg>
      <div className="gym-chart-legend">
        {series.map((s) => (
          <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
    </div>
  );
}

function BarChart({ data, unit }: {
  data: { label: string; value: number }[]; unit: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="gym-bars" role="img"
      aria-label={data.map((d) => `${d.label}: ${fmtNum(d.value)} ${unit}`).join(", ")}>
      {data.map((d) => (
        <div className="gym-bar-col" key={d.label} title={`${d.label} · ${fmtNum(d.value)} ${unit}`}>
          <span className="gym-bar-value">{d.value ? fmtNum(d.value) : ""}</span>
          <span className="gym-bar-track">
            <span className="gym-bar-fill"
              style={{ height: `${Math.max(d.value ? 4 : 0, (d.value / max) * 100)}%` }} />
          </span>
          <span className="gym-bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── page ─────────────────────────────────────────────────────────────
export default function GymProgress() {
  const { state, patch, todayKey } = usePlanner();
  const gym = state.gym;
  const unit = gym.settings.units;
  const [undo, setUndo] = useState<{ msg: string; run: () => void } | null>(null);
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [openSessions, setOpenSessions] = useState<Set<string>>(new Set());
  const [pickedExercise, setPickedExercise] = useState<string | null>(null);
  const [trendGroup, setTrendGroup] = useState<MuscleGroup>("legs");
  const [customRest, setCustomRest] = useState("");
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const history = useMemo(() => historyList(gym.sessions), [gym.sessions]);
  const board = useMemo(() => prBoard(gym.sessions), [gym.sessions]);
  const events = useMemo(() => prEvents(gym.sessions, 6), [gym.sessions]);
  const trained = useMemo(() => trainedExercises(gym.sessions), [gym.sessions]);
  const trend = useMemo(
    () => weeklyTrend(gym.sessions, todayKey, 8, gym.customExercises),
    [gym.sessions, todayKey, gym.customExercises]);
  const heat = useMemo(() => heatmap(gym.sessions, todayKey, 12, gym.cardio), [gym.sessions, gym.cardio, todayKey]);
  const streak = useMemo(() => streaks(gym.sessions, todayKey, gym.cardio), [gym.sessions, gym.cardio, todayKey]);
  const bw = useMemo(() => bodyWeightSummary(gym.bodyWeight), [gym.bodyWeight]);

  const exerciseKey = pickedExercise ?? trained[0]?.key ?? null;
  const series = useMemo(
    () => (exerciseKey ? exerciseSeries(gym.sessions, exerciseKey) : []),
    [gym.sessions, exerciseKey]);
  const exerciseName = trained.find((t) => t.key === exerciseKey)?.name
    ?? EXERCISE_LIBRARY.find((e) => e.id === exerciseKey)?.name ?? "Exercise";

  // body-weight form
  const [bwDate, setBwDate] = useState(todayKey);
  const [bwKg, setBwKg] = useState("");
  const [bwMsg, setBwMsg] = useState<string | null>(null);

  // goal form
  const [editingGoal, setEditingGoal] = useState<string | null>(null);
  const [gTitle, setGTitle] = useState("");
  const [gKind, setGKind] = useState<GymGoalKind>("exercise");
  const [gExercise, setGExercise] = useState(EXERCISE_LIBRARY[2].id); // BB Bench Press
  const [gTarget, setGTarget] = useState("");
  const [gCurrent, setGCurrent] = useState("");
  const [gUnit, setGUnit] = useState("kg");
  const [goalMsg, setGoalMsg] = useState<string | null>(null);

  const hasSessions = gym.sessions.length > 0;
  const thisWeek = trend[trend.length - 1];

  const deleteSession = (sessionId: string) => {
    const { removed } = removeSession(gym.sessions, sessionId);
    if (!removed) return;
    if (!window.confirm(`Delete “${removed.session.title}” (${fmtDate(removed.session.date)}) from history?`)) return;
    patch((s) => {
      s.gym.sessions = removeSession(s.gym.sessions, sessionId).sessions;
      return s;
    });
    setUndo({
      msg: `Deleted ${removed.session.title} · ${fmtDate(removed.session.date)}.`,
      run: () => patch((s) => {
        s.gym.sessions = restoreSession(s.gym.sessions, removed);
        return s;
      }),
    });
  };

  const deleteEntry = (sessionId: string, entryIndex: number) => {
    const { removed } = removeEntryAt(gym.sessions, sessionId, entryIndex);
    if (!removed) return;
    patch((s) => {
      s.gym.sessions = removeEntryAt(s.gym.sessions, sessionId, entryIndex).sessions;
      return s;
    });
    setUndo({
      msg: `Deleted ${removed.entry.exercise} ${entrySummary(removed.entry, unit)}.`,
      run: () => patch((s) => {
        s.gym.sessions = restoreEntry(s.gym.sessions, removed);
        return s;
      }),
    });
  };

  const submitBodyWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = displayToKg(parseFloat(bwKg), unit);
    if (!bwDate || !(kg > 0 && kg <= 500)) {
      setBwMsg(`Enter a date and a weight in ${unit}, e.g. ${unit === "lb" ? "160" : "72.5"}.`);
      return;
    }
    const replaced = gym.bodyWeight.some((x) => x.date === bwDate);
    patch((s) => {
      s.gym.bodyWeight = upsertBodyWeight(s.gym.bodyWeight, bwDate, kg, uid);
      return s;
    });
    setBwKg("");
    setBwMsg(replaced
      ? `Updated ${fmtDate(bwDate)} to ${fmtWeight(kg, unit)}.`
      : `Logged ${fmtWeight(kg, unit)} on ${fmtDate(bwDate)}.`);
  };

  const deleteBodyWeight = (id: string) => {
    const entry = gym.bodyWeight.find((x) => x.id === id);
    if (!entry) return;
    patch((s) => {
      s.gym.bodyWeight = s.gym.bodyWeight.filter((x) => x.id !== id);
      return s;
    });
    setUndo({
      msg: `Deleted weigh-in ${fmtWeight(entry.kg, unit)} · ${fmtDate(entry.date)}.`,
      run: () => patch((s) => {
        s.gym.bodyWeight = sortedBodyWeight([...s.gym.bodyWeight, entry]);
        return s;
      }),
    });
  };

  const resetGoalForm = () => {
    setEditingGoal(null); setGTitle(""); setGTarget(""); setGCurrent("");
    setGKind("exercise"); setGUnit("kg");
  };

  const submitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const typedTarget = parseFloat(gTarget);
    if (!(typedTarget > 0)) { setGoalMsg("Give the goal a target number."); return; }
    const target = gKind === "exercise" || gKind === "bodyweight"
      ? displayToKg(typedTarget, unit) : typedTarget;
    const lib = EXERCISE_LIBRARY.find((x) => x.id === gExercise);
    const custom = gym.customExercises.find((x) => `custom:${x.id}` === gExercise);
    const exerciseName = lib?.name ?? custom?.name;
    const title = gTitle.trim() || (gKind === "exercise" && exerciseName
      ? `${exerciseName} ${fmtWeight(target, unit)}`
      : gKind === "frequency" ? `Train ${target} days a week`
      : gKind === "bodyweight" ? `Body weight ${fmtWeight(target, unit)}` : "Goal");
    const existing = gym.goals.find((g) => g.id === editingGoal);
    const goal: GymGoal = {
      id: existing?.id ?? uid(),
      title, target,
      current: gKind === "manual" ? (parseFloat(gCurrent) || 0) : (existing?.current ?? 0),
      unit: gKind === "frequency" ? "days/week"
        : gKind === "manual" ? gUnit.trim() : "kg",
      kind: gKind,
      ...(gKind === "exercise" && lib ? { exerciseId: lib.id, exerciseName: lib.name } : {}),
      ...(gKind === "exercise" && custom ? { exerciseName: custom.name } : {}),
      ...(gKind === "bodyweight"
        ? { start: existing?.start ?? bw.latest?.kg ?? target } : {}),
    };
    patch((s) => {
      const i = s.gym.goals.findIndex((g) => g.id === goal.id);
      if (i >= 0) s.gym.goals[i] = goal; else s.gym.goals.push(goal);
      return s;
    });
    setGoalMsg(existing ? `Updated “${title}”.` : `Goal set: ${title}.`);
    resetGoalForm();
  };

  const editGoal = (goal: GymGoal) => {
    setEditingGoal(goal.id);
    setGTitle(goal.title);
    setGKind(goal.kind ?? "manual");
    setGTarget(String(goal.kind === "exercise" || goal.kind === "bodyweight"
      ? kgToDisplay(goal.target, unit) : goal.target));
    setGCurrent(String(goal.current));
    setGUnit(goal.unit || "kg");
    if (goal.exerciseId) setGExercise(goal.exerciseId);
    document.getElementById("gym-goal-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const deleteGoal = (goal: GymGoal) => {
    const index = gym.goals.findIndex((g) => g.id === goal.id);
    patch((s) => {
      s.gym.goals = s.gym.goals.filter((g) => g.id !== goal.id);
      return s;
    });
    if (editingGoal === goal.id) resetGoalForm();
    setUndo({
      msg: `Deleted goal “${goal.title}”.`,
      run: () => patch((s) => {
        const next = [...s.gym.goals];
        next.splice(Math.min(index, next.length), 0, goal);
        s.gym.goals = next;
        return s;
      }),
    });
  };

  return (
    <div>
      <div className="gym-hero">
        <h1>Progress</h1>
        <p className="gym-sub">
          {hasSessions
            ? "History, records and strength — grown from every set you've logged."
            : "Log your first workout and this page starts growing."}
        </p>
      </div>

      {undo && (
        <p className="gym-alert gym-quick-msg" role="status">
          <span>{undo.msg}</span>
          <button type="button" className="gym-undo"
            onClick={() => { undo.run(); setUndo(null); }}>Undo</button>
          <button type="button" className="gym-undo" onClick={() => setUndo(null)}>
            Dismiss
          </button>
        </p>
      )}

      <div className="gym-grid">
        <div className="gym-card">
          <small>Workouts</small>
          <div className="gym-big">{streak.totalSessions}</div>
          <div className="gym-note">
            {streak.trainingDays} training days · {streak.sessionsThisWeek} this week
          </div>
        </div>
        <div className="gym-card">
          <small>Weeks in a row</small>
          <div className="gym-big">{streak.currentWeekStreak} wk</div>
          <div className="gym-note">
            {streak.currentDayStreak > 0
              ? `${streak.currentDayStreak}-day run · longest ${streak.longestDayStreak} days`
              : `Longest run ${streak.longestDayStreak} days`}
          </div>
        </div>
        <div className="gym-card">
          <small>Total weight moved this week</small>
          <div className="gym-big">{fmtVolume(thisWeek?.volumeKg ?? 0, unit)}</div>
          <div className="gym-note">
            {thisWeek?.sets ?? 0} sets · every set's weight × reps, added up
            (60 {unit} × 8 reps = 480)
          </div>
        </div>
        <div className="gym-card">
          <small>Body weight</small>
          <div className="gym-big">{bw.latest ? fmtWeight(bw.latest.kg, unit) : "—"}</div>
          <div className="gym-note">
            {bw.latest
              ? `${fmtDate(bw.latest.date)}${bw.changeKg !== null
                  ? ` · ${fmtWeightDelta(bw.changeKg, unit)} since last` : ""}`
              : "No weigh-ins yet — add one below."}
          </div>
        </div>
      </div>

      {/* Consistency */}
      <section className="gym-section" aria-label="Consistency">
        <h2>Showing up</h2>
        {hasSessions ? (
          <>
            <div className="gym-heat" role="img"
              aria-label={`Training days over the last 12 weeks. ${streak.trainingDays} training days total.`}>
              {heat.map((week, w) => (
                <div className="gym-heat-col" key={w}>
                  {week.map((cell) => (
                    <span key={cell.date}
                      className={`gym-heat-cell${cell.future ? " future" : ""}`}
                      data-level={cell.sets === 0 ? 0 : cell.sets < 6 ? 1 : cell.sets < 12 ? 2 : 3}
                      title={`${fmtDateYear(cell.date)}${cell.sets ? ` · ${cell.sets} sets` : " · rest"}`} />
                  ))}
                </div>
              ))}
            </div>
            <p className="gym-note">
              Last 12 weeks, Mon–Sun. Brighter = more sets. Rest days are
              part of the plan — the week streak is what matters.
            </p>
          </>
        ) : (
          <div className="gym-empty">
            No training days yet. <Link href="/gym">Start a workout</Link> or
            quick-log a set and your first square lights up.
          </div>
        )}
      </section>

      {/* Weekly volume + muscle trend */}
      <section className="gym-section" aria-label="Weekly volume">
        <h2>Total weight moved each week</h2>
        {hasSessions ? (
          <>
            <BarChart unit={unit} data={trend.map((w) => ({
              label: fmtDate(w.weekStart),
              value: Math.round(kgToDisplay(w.volumeKg, unit)),
            }))} />
            <p className="gym-note">Total weight moved per week — weight × reps for every done set, added up.</p>
            <h3 className="gym-subhead">Sets per week — {GROUP_LABEL[trendGroup]}</h3>
            <div className="gym-chips" role="group" aria-label="Muscle group">
              {MUSCLE_GROUPS.map((g) => (
                <button key={g} type="button"
                  className={g === trendGroup ? "sel" : ""}
                  aria-pressed={g === trendGroup}
                  onClick={() => setTrendGroup(g)}>
                  {GROUP_LABEL[g]}
                </button>
              ))}
            </div>
            <BarChart unit="sets" data={trend.map((w) => ({
              label: fmtDate(w.weekStart),
              value: Math.round(w.groupSets[trendGroup] * 10) / 10,
            }))} />
            <p className="gym-note">
              Primary muscle counts 1 set, helpers ½ — same maths as the
              muscle-map glow (~12/week = full ember).
            </p>
          </>
        ) : (
          <div className="gym-empty">Weekly volume appears after your first logged sets.</div>
        )}
      </section>

      {/* Exercise progression */}
      <section className="gym-section" aria-label="Exercise progression">
        <h2>Getting stronger?</h2>
        {trained.length ? (
          <>
            <label className="gym-quick-label" htmlFor="gym-exercise-pick">Exercise</label>
            <select id="gym-exercise-pick" className="gym-search"
              value={exerciseKey ?? ""}
              onChange={(e) => setPickedExercise(e.target.value)}>
              <optgroup label="You've trained">
                {trained.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name} · {t.sessions} session{t.sessions === 1 ? "" : "s"}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Library">
                {EXERCISE_LIBRARY.filter(
                  (e) => !trained.some((t) => t.key === e.id)).map((e) => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </optgroup>
            </select>
            {series.length ? (
              <>
                <LineChart unit={unit} series={[
                  { label: "Top set", color: "#e8a04c",
                    points: series.map((p) => ({ date: p.date, value: kgToDisplay(p.topWeightKg, unit) })) },
                  { label: "Est. 1RM", color: "#a6b596",
                    points: series.map((p) => ({ date: p.date, value: kgToDisplay(p.best1RMKg, unit) })) },
                ]} />
                {(() => {
                  const cmp = compareLastTwo(gym.sessions, exerciseKey ?? "");
                  const recs = repRangeRecords(gym.sessions, exerciseKey ?? "");
                  const best1 = Math.max(...series.map((p) => p.best1RMKg));
                  return (
                    <div className="gym-compare">
                      {cmp && (
                        <p className="gym-note" role="status">
                          Last time ({fmtDate(cmp.latest.date)}): top {fmtWeight(cmp.latest.topKg, unit)},
                          {" "}{fmtVolume(cmp.latest.volumeKg, unit)} total — vs {fmtDate(cmp.previous.date)}:{" "}
                          {cmp.topDeltaKg > 0 ? `+${fmtWeight(cmp.topDeltaKg, unit)} heavier` :
                            cmp.topDeltaKg < 0 ? `${fmtWeight(Math.abs(cmp.topDeltaKg), unit)} lighter` : "same top weight"},
                          {" "}{cmp.volumeDeltaKg >= 0 ? "+" : "−"}{fmtVolume(Math.abs(cmp.volumeDeltaKg), unit)} volume.
                        </p>
                      )}
                      {recs.length > 0 && (
                        <p className="gym-note">
                          Best by reps: {recs.map((r) =>
                            `${r.label} ${fmtWeight(r.bestKg, unit)}×${r.reps}`).join(" · ")}
                        </p>
                      )}
                      {best1 > 0 && (
                        <details className="gym-onerm">
                          <summary>What % of my max is this? (est. 1RM {fmtWeight(best1, unit)})</summary>
                          <p className="gym-note">
                            {oneRmTable(best1).map((r) =>
                              `${r.pct}% = ${fmtWeight(r.kg, unit)}`).join(" · ")}
                          </p>
                        </details>
                      )}
                    </div>
                  );
                })()}
                <p className="gym-note">
                  {exerciseName}: top set {fmtWeight(series[series.length - 1].topWeightKg, unit)}
                  {" "}({fmtDate(series[series.length - 1].date)}) · best est. 1RM{" "}
                  {fmtWeight(Math.max(...series.map((p) => p.best1RMKg)), unit)} (Epley).
                  {series.length === 1 && " One session so far — the line grows as you train it."}
                </p>
              </>
            ) : (
              <div className="gym-empty" style={{ marginTop: 12 }}>
                No logged sets for {exerciseName} yet.
              </div>
            )}
          </>
        ) : (
          <div className="gym-empty">
            Train an exercise and its top-set + estimated 1RM line grows here.
          </div>
        )}
      </section>

      {/* PRs */}
      <section className="gym-section" aria-label="Personal records">
        <h2>Your best lifts</h2>
        {events.length > 0 && (
          <div className="gym-pr-events">
            {events.map((ev, i) => (
              <p key={i} className="gym-note">
                🏆 <strong>{ev.name}</strong>{" "}
                {ev.kind === "weight" ? fmtWeight(ev.kg, unit) : `est. 1RM ${fmtWeight(ev.kg, unit)}`}
                {" "}(was {fmtWeight(ev.previousKg, unit)}) · {fmtDate(ev.date)}
              </p>
            ))}
          </div>
        )}
        {board.length ? (
          <div className="gym-library-grid">
            {board.map((pr) => (
              <div className="gym-card" key={pr.key}>
                <small>{pr.sessions} session{pr.sessions === 1 ? "" : "s"} · last {fmtDate(pr.lastDate)}</small>
                <div className="gym-exercise-name">{pr.name}</div>
                <div className="gym-note">
                  {pr.bestWeight
                    ? <>Best <strong>{fmtWeight(pr.bestWeight.kg, unit)} × {pr.bestWeight.reps}</strong>
                        {" "}({fmtDate(pr.bestWeight.date)})<br /></>
                    : <>Bodyweight / unweighted<br /></>}
                  {pr.best1RM && <>Est. 1RM <strong>{fmtWeight(pr.best1RM.kg, unit)}</strong><br /></>}
                  {pr.bestSetVolume && pr.bestSetVolume.kg > 0 && (
                    <>Best set volume {fmtVolume(pr.bestSetVolume.kg, unit)}
                      {" "}({fmtWeight(pr.bestSetVolume.weightKg, unit)} × {pr.bestSetVolume.reps})<br /></>
                  )}
                  {pr.bestSessionVolume && pr.bestSessionVolume.kg > 0 && (
                    <>Best session volume {fmtVolume(pr.bestSessionVolume.kg, unit)}</>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="gym-empty">
            No records yet — your first logged set of each exercise sets the
            baseline, and beating it earns the trophy.
          </div>
        )}
      </section>

      {/* Body weight */}
      <section className="gym-section" aria-label="Body weight">
        <h2>Body weight</h2>
        {bw.latest && (
          <p className="gym-note" style={{ marginTop: 0 }}>
            Latest <strong>{fmtWeight(bw.latest.kg, unit)}</strong> ({fmtDate(bw.latest.date)})
            {bw.changeKg !== null && <> · {fmtWeightDelta(bw.changeKg, unit)} since previous</>}
            {bw.change30Kg !== null && <> · {fmtWeightDelta(bw.change30Kg, unit)} vs ~30 days ago</>}
          </p>
        )}
        {gym.bodyWeight.length > 0 && (
          <LineChart unit={unit} series={[{
            label: "Body weight", color: "#d6b26a",
            points: sortedBodyWeight(gym.bodyWeight)
              .map((e) => ({ date: e.date, value: kgToDisplay(e.kg, unit) })),
          }]} />
        )}
        <form className="gym-custom-form" onSubmit={submitBodyWeight}
          style={{ marginTop: 12 }}>
          <label>Date
            <input type="date" value={bwDate} max={todayKey}
              onChange={(e) => setBwDate(e.target.value)} required />
          </label>
          <label>Weight ({unit})
            <input type="number" inputMode="decimal" step="0.1" min="1" max="500"
              value={bwKg} onChange={(e) => setBwKg(e.target.value)}
              placeholder={unit === "lb" ? "160" : "72.5"} required />
          </label>
          <button className="gym-btn" type="submit">Log weight</button>
        </form>
        {bwMsg && <p className="gym-note" role="status">{bwMsg}</p>}
        {gym.bodyWeight.length > 0 && (
          <ul className="gym-plan-list">
            {sortedBodyWeight(gym.bodyWeight).slice(-6).reverse().map((e) => (
              <li key={e.id}>
                <span className="gym-plan-main">
                  <strong>{fmtWeight(e.kg, unit)}</strong>
                  <span className="gym-note"> · {fmtDateYear(e.date)}</span>
                </span>
                <button type="button" className="gym-delete"
                  aria-label={`Delete weigh-in ${fmtWeight(e.kg, unit)} on ${e.date}`}
                  onClick={() => deleteBodyWeight(e.id)}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Goals */}
      <section className="gym-section" aria-label="Fitness goals">
        <h2>Goals</h2>
        {gym.goals.length ? (
          <div className="gym-goals">
            {gym.goals.map((goal) => {
              const p = goalProgress(goal, gym.sessions, gym.bodyWeight, todayKey, unit);
              return (
                <div className="gym-goal" key={goal.id}>
                  <div className="gym-goal-head">
                    <strong>{p.achieved ? "🏆 " : ""}{goal.title}</strong>
                    <span className="gym-routine-actions">
                      <button type="button" className="gym-undo"
                        onClick={() => editGoal(goal)}>Edit</button>
                      <button type="button" className="gym-delete"
                        aria-label={`Delete goal ${goal.title}`}
                        onClick={() => deleteGoal(goal)}>✕</button>
                    </span>
                  </div>
                  <div className="gym-progress" role="progressbar"
                    aria-valuenow={Math.round(p.pct * 100)} aria-valuemin={0}
                    aria-valuemax={100} aria-label={`${goal.title} progress`}>
                    <span style={{ width: `${Math.round(p.pct * 100)}%` }} />
                  </div>
                  <p className="gym-note">
                    {p.label} · {Math.round(p.pct * 100)}%
                    {p.achieved ? " · achieved!" : ""}
                    {p.derived ? "" : " · manual progress"}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gym-empty">
            No goals yet. Try “BB Bench Press {unit === "lb" ? "220 lb" : "100 kg"}”, train 5 days a week,
            or a body-weight target — progress fills itself from your logs.
          </div>
        )}
        <form id="gym-goal-form" className="gym-goal-form" onSubmit={submitGoal}>
          <h3 className="gym-subhead">{editingGoal ? "Edit goal" : "New goal"}</h3>
          <div className="gym-custom-form">
            <label>Kind
              <select value={gKind}
                onChange={(e) => setGKind(e.target.value as GymGoalKind)}>
                <option value="exercise">Exercise weight</option>
                <option value="frequency">Training days / week</option>
                <option value="bodyweight">Body weight</option>
                <option value="manual">Manual</option>
              </select>
            </label>
            {gKind === "exercise" && (
              <label>Exercise
                <select value={gExercise} onChange={(e) => setGExercise(e.target.value)}>
                  {EXERCISE_LIBRARY.map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                  {gym.customExercises.map((c) => (
                    <option key={c.id} value={`custom:${c.id}`}>{c.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label>{gKind === "frequency" ? "Days per week"
              : gKind === "manual" ? "Target" : `Target (${unit})`}
              <input type="number" inputMode="decimal" step="any" min="0"
                value={gTarget} onChange={(e) => setGTarget(e.target.value)}
                placeholder={gKind === "exercise" ? (unit === "lb" ? "220" : "100") : gKind === "frequency" ? "5" : (unit === "lb" ? "165" : "75")}
                required />
            </label>
            {gKind === "manual" && (
              <>
                <label>Current
                  <input type="number" inputMode="decimal" step="any" min="0"
                    value={gCurrent} onChange={(e) => setGCurrent(e.target.value)}
                    placeholder="0" />
                </label>
                <label>Unit
                  <input value={gUnit} onChange={(e) => setGUnit(e.target.value)}
                    placeholder="kg / reps / km" />
                </label>
              </>
            )}
            <label>Title (optional)
              <input value={gTitle} onChange={(e) => setGTitle(e.target.value)}
                placeholder="Auto from the goal" />
            </label>
            <button className="gym-btn" type="submit">
              {editingGoal ? "Save goal" : "Add goal"}
            </button>
            {editingGoal && (
              <button className="gym-btn ghost" type="button" onClick={resetGoalForm}>
                Cancel
              </button>
            )}
          </div>
          {goalMsg && <p className="gym-note" role="status">{goalMsg}</p>}
        </form>
      </section>


      {/* Cardio */}
      <section className="gym-section" aria-label="Cardio">
        <h2>Cardio</h2>
        {gym.cardio.length ? (
          <>
            <p className="gym-note">
              {weeklyCardio(gym.cardio, todayKey).minutes} min this week
              {weeklyCardio(gym.cardio, todayKey).distanceKm
                ? ` · ${weeklyCardio(gym.cardio, todayKey).distanceKm} km` : ""}
              {" "}· counts toward streaks and day score, never inflates strength sets.
            </p>
            <div className="gym-bars" aria-label="Weekly cardio minutes">
              {cardioWeeklyTrend(gym.cardio, todayKey).map((w) => {
                const max = Math.max(60, ...cardioWeeklyTrend(gym.cardio, todayKey).map((x) => x.minutes));
                return (
                  <div className="gym-bar-col" key={w.weekStart}>
                    <span className="gym-bar-value">{w.minutes || ""}</span>
                    <span className="gym-bar-track">
                      <span className="gym-bar-fill" style={{ height: `${(w.minutes / max) * 100}%` }} />
                    </span>
                    <span className="gym-bar-label">{fmtDate(w.weekStart)}</span>
                  </div>
                );
              })}
            </div>
            <ul className="gym-plan-list">
              {[...gym.cardio].reverse().slice(0, 20).map((c) => (
                <li key={c.id}>
                  <span className="gym-plan-main">
                    <strong>🏃 {c.label}</strong>
                    <span className="gym-note gym-block">{fmtDateYear(c.date)} · {cardioSummary(c)}</span>
                  </span>
                  <button type="button" className="gym-delete"
                    aria-label={`Delete ${c.label} ${cardioSummary(c)}`}
                    onClick={() => {
                      const { removed } = removeCardio(gym.cardio, c.id);
                      if (!removed) return;
                      patch((st) => { st.gym.cardio = removeCardio(st.gym.cardio, c.id).cardio; return st; });
                      setUndo({
                        msg: `Deleted ${c.label} ${cardioSummary(c)}.`,
                        run: () => patch((st) => { st.gym.cardio = restoreCardio(st.gym.cardio, removed); return st; }),
                      });
                    }}>✕</button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="gym-empty">
            No cardio yet. Log it on <Link href="/gym">Today</Link> — type
            “treadmill 20 min” or use the cardio form.
          </div>
        )}
      </section>

      {/* History */}
      <section className="gym-section" aria-label="Workout history">
        <h2>History</h2>
        {history.length ? (
          <div className="gym-history">
            {history.map((s) => {
              const stats = sessionStats(s, gym.customExercises);
              const open = openSessions.has(s.id);
              return (
                <div className="gym-routine-card" key={s.id}>
                  <button type="button" className="gym-routine-head"
                    aria-expanded={open}
                    onClick={() => setOpenSessions((prev) => {
                      const next = new Set(prev);
                      if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                      return next;
                    })}>
                    <span>
                      <strong>{s.title}</strong>
                      <span className="gym-note gym-block">
                        {fmtDateYear(s.date)} · {stats.doneSets} sets ·{" "}
                        {fmtVolume(stats.volumeKg, unit)}
                        {s.durationMin ? ` · ${s.durationMin} min` : ""}
                        {stats.muscles.length
                          ? ` · ${stats.muscles.map((m) => GROUP_LABEL[m]).join(", ")}`
                          : ""}
                      </span>
                    </span>
                    <span aria-hidden="true">{open ? "▾" : "▸"}</span>
                  </button>
                  {open && (
                    <div className="gym-routine-body">
                      <ul className="gym-plan-list" style={{ marginTop: 0 }}>
                        {s.entries.map((entry, entryIndex) => (
                          <li key={entryIndex}>
                            <span className="gym-plan-main">
                              <strong>{entry.exercise}</strong>
                              <span className="gym-note gym-block">
                                {entry.sets.filter((x) => x.done)
                                  .map((x) => x.weightKg > 0
                                    ? `${fmtWeight(x.weightKg, unit)} × ${x.reps}`
                                    : `${x.reps} reps`)
                                  .join(" · ") || entrySummary(entry, unit)}
                              </span>
                            </span>
                            <span className="gym-today-actions">
                              <button type="button" className="gym-undo"
                                aria-label={`Edit ${entry.exercise} sets`}
                                onClick={() => setEditingEntry(
                                  editingEntry === `${s.id}-${entryIndex}` ? null : `${s.id}-${entryIndex}`)}>
                                Edit
                              </button>
                              <button type="button" className="gym-delete"
                                aria-label={`Delete ${entry.exercise} from ${s.title}`}
                                onClick={() => deleteEntry(s.id, entryIndex)}>✕</button>
                            </span>
                            {editingEntry === `${s.id}-${entryIndex}` && (
                              <EntryEditor entry={entry} unit={unit}
                                onCancel={() => setEditingEntry(null)}
                                onSave={(sets) => {
                                  const { previous } = editEntrySets(gym.sessions, s.id, entryIndex, sets);
                                  patch((st) => {
                                    st.gym.sessions = editEntrySets(st.gym.sessions, s.id, entryIndex, sets).sessions;
                                    return st;
                                  });
                                  setEditingEntry(null);
                                  if (previous) setUndo({
                                    msg: `Updated ${entry.exercise} sets — PRs and charts recomputed.`,
                                    run: () => patch((st) => {
                                      st.gym.sessions = editEntrySets(st.gym.sessions, s.id, entryIndex, previous.sets).sessions;
                                      return st;
                                    }),
                                  });
                                }} />
                            )}
                          </li>
                        ))}
                      </ul>
                      <button type="button" className="gym-btn danger"
                        style={{ marginTop: 12 }}
                        onClick={() => deleteSession(s.id)}>
                        Delete this workout
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gym-empty">
            No workouts in history yet. Finish a session or quick-log a set
            on <Link href="/gym">Today</Link> and it lands here.
          </div>
        )}
      </section>

      {/* Forge settings (G5) */}
      <section className="gym-section" id="gym-settings" aria-label="Settings">
        <h2>Settings</h2>

        <h3 className="gym-subhead">Weight units</h3>
        <div className="gym-chips" role="group" aria-label="Weight units">
          {(["kg", "lb"] as const).map((u) => (
            <button key={u} type="button"
              className={unit === u ? "sel" : ""}
              aria-pressed={unit === u}
              onClick={() => {
                patch((s) => { s.gym.settings.units = u; return s; });
                setSettingsMsg(u === "lb"
                  ? "Showing pounds. History stays stored in kg underneath — nothing is rewritten."
                  : "Showing kilograms.");
              }}>
              {u === "kg" ? "Kilograms (kg)" : "Pounds (lb)"}
            </button>
          ))}
        </div>
        <p className="gym-note">
          Applies to the logger, quick-log (bare numbers), PRs, charts,
          body weight and goals. An explicit “60 kg” / “135 lb” in
          quick-log always wins.
        </p>

        <h3 className="gym-subhead">Default rest timer</h3>
        <div className="gym-chips" role="group" aria-label="Default rest seconds">
          {[60, 90, 120, 180].map((s) => (
            <button key={s} type="button"
              className={gym.settings.restSeconds === s ? "sel" : ""}
              aria-pressed={gym.settings.restSeconds === s}
              onClick={() => {
                patch((st) => { st.gym.settings.restSeconds = s; return st; });
                setSettingsMsg(`Rest timer defaults to ${s} seconds.`);
              }}>
              {s}s
            </button>
          ))}
        </div>
        <form
          className="gym-custom-form"
          onSubmit={(e) => {
            e.preventDefault();
            const s = Math.round(Number(customRest));
            if (!(s >= 15 && s <= 600)) {
              setSettingsMsg("Custom rest must be 15–600 seconds.");
              return;
            }
            patch((st) => { st.gym.settings.restSeconds = s; return st; });
            setCustomRest("");
            setSettingsMsg(`Rest timer defaults to ${s} seconds.`);
          }}
        >
          <label>Custom rest (seconds)
            <input type="number" inputMode="numeric" min="15" max="600"
              value={customRest} onChange={(e) => setCustomRest(e.target.value)}
              placeholder={String(gym.settings.restSeconds)} />
          </label>
          <button className="gym-btn ghost" type="submit">Set rest</button>
        </form>
        <p className="gym-note">
          Auto-starts when you tick a set in the logger. Currently{" "}
          {gym.settings.restSeconds}s.
        </p>


        {settingsMsg && <p className="gym-note" role="status">{settingsMsg}</p>}
      </section>
    </div>
  );
}
